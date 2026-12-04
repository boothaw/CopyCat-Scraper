import asyncio
import json
import os
import time
import uuid
from contextlib import asynccontextmanager
from io import BytesIO

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sse_starlette.sse import EventSourceResponse

from scraper import scrape_article
from sitemap import discover_articles
from exporter import build_docx
from auth import check_login, require_auth
from netsafety import UnsafeURLError, assert_safe_url


# ---------- SECURITY ----------

# Comma-separated list of allowed origins, e.g. "https://myapp.netlify.app"
# Falls back to * for local development when the env var is not set.
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS: list[str] = (
    [o.strip() for o in _raw_origins.split(",") if o.strip()]
    if _raw_origins
    else ["*"]
)


def check_url(url: str) -> None:
    """Raise 400 if the URL targets localhost or a private network."""
    try:
        assert_safe_url(url)
    except UnsafeURLError as exc:
        raise HTTPException(status_code=400, detail=f"URL not allowed: {exc}")


# ---------- FILE STORE (with TTL cleanup) ----------

# {file_id: (buffer, created_at_epoch)}
file_store: dict[str, tuple[BytesIO, float]] = {}
FILE_TTL = 1800  # 30 minutes


async def _cleanup_loop():
    """Background task: purge files older than FILE_TTL every 5 minutes."""
    while True:
        await asyncio.sleep(300)
        cutoff = time.time() - FILE_TTL
        expired = [k for k, (_, ts) in file_store.items() if ts < cutoff]
        for k in expired:
            del file_store[k]


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(_cleanup_loop())
    yield
    task.cancel()


# ---------- APP ----------

app = FastAPI(title="Content Scraper API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- MODELS ----------

class LoginRequest(BaseModel):
    password: str = Field(max_length=256)

class DiscoverRequest(BaseModel):
    url: str = Field(max_length=2048)

class ScrapeRequest(BaseModel):
    urls: list[str] = Field(max_length=500)


# ---------- ROUTES ----------

@app.get("/")
def root():
    return {"status": "ok", "message": "Content Scraper API is running"}


@app.post("/login")
def login(req: LoginRequest, request: Request):
    """Trade the app password for a short-lived bearer token."""
    return {"token": check_login(request, req.password)}


@app.get("/auth/check", dependencies=[Depends(require_auth)])
def auth_check():
    return {"ok": True}


@app.post("/discover", dependencies=[Depends(require_auth)])
def discover(req: DiscoverRequest):
    """Auto-detect sitemap from the given URL and return a list of article URLs."""
    check_url(req.url)
    articles, method = discover_articles(req.url)
    if not articles:
        raise HTTPException(
            status_code=404,
            detail="No articles found. The site may block crawlers, or try pasting URLs manually."
        )
    return {"articles": articles, "count": len(articles), "method": method}


@app.post("/scrape", dependencies=[Depends(require_auth)])
async def scrape(req: ScrapeRequest):
    """Scrape a list of URLs, stream progress via SSE, and store the resulting .docx."""
    for url in req.urls:
        check_url(url)

    urls = req.urls
    total = len(urls)
    file_id = str(uuid.uuid4())
    scraped_articles = []
    errors = []

    async def event_generator():
        nonlocal scraped_articles, errors
        # Fire immediately so the client knows the stream is live
        yield {
            "data": json.dumps({
                "type": "progress",
                "current": 0,
                "total": total,
                "title": "Starting…",
            })
        }
        await asyncio.sleep(0)

        for i, url in enumerate(urls, start=1):
            article = await asyncio.to_thread(scrape_article, url)
            if article:
                scraped_articles.append(article)
                yield {
                    "data": json.dumps({
                        "type": "progress",
                        "current": i,
                        "total": total,
                        "title": article["title"],
                    })
                }
            else:
                errors.append(url)
                yield {
                    "data": json.dumps({
                        "type": "error",
                        "url": url,
                        "message": "Failed to extract content",
                    })
                }
            await asyncio.sleep(0)

        if scraped_articles:
            docx_buf = await asyncio.to_thread(build_docx, scraped_articles)
            file_store[file_id] = (docx_buf, time.time())

        yield {
            "data": json.dumps({
                "type": "done",
                "file_id": file_id if scraped_articles else None,
                "success_count": len(scraped_articles),
                "error_count": len(errors),
                "errors": errors,
            })
        }

    return EventSourceResponse(event_generator())


@app.get("/download/{file_id}", dependencies=[Depends(require_auth)])
def download(file_id: str):
    """Return the generated .docx file and remove it from memory."""
    entry = file_store.pop(file_id, None)
    if entry is None:
        raise HTTPException(status_code=404, detail="File not found or already downloaded")

    buf, _ = entry
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="scraped-content-{file_id[:8]}.docx"'},
    )
