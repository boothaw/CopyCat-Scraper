# CopyCat Scraper

A full-stack web application for scraping website content and exporting articles as formatted Word documents (.docx), ready for upload to Google Docs.

Built for iVET360 internal use.

---

## Features

- **Site discovery** — Finds all articles on a website via sitemap or crawling fallback
- **Manual URL entry** — Paste a list of specific URLs to scrape
- **Smart content extraction** — Handles Divi, Elementor, Beaver Builder, Gutenberg, and standard HTML
- **Real-time progress** — Live updates via Server-Sent Events while scraping
- **Word export** — Generates a clean `.docx` with headings, lists, tables, and per-article metadata
- **Password gate** — Session-based access control
- **SSRF protection** — Blocks requests to private IP ranges

---

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16, React 19, Tailwind CSS 4, TypeScript |
| Backend | Python, FastAPI, uvicorn |
| Scraping | Readability, BeautifulSoup4, lxml |
| Export | python-docx |
| Deployment | Netlify (frontend), Render.com (backend) |

---

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.11+

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Server runs at `http://localhost:8000`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:3000`.

### Environment Variables

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_APP_PASSWORD=your_password_here
```

---

## API Reference

### `POST /discover`

Discovers article URLs from a website using sitemap parsing or crawl fallback.

**Request:**
```json
{ "url": "https://example.com" }
```

**Response:**
```json
{
  "articles": [{ "url": "...", "title": "..." }],
  "count": 42,
  "method": "sitemap"
}
```

---

### `POST /scrape`

Scrapes a list of URLs and streams progress via Server-Sent Events.

**Request:**
```json
{ "urls": ["https://example.com/article-1", "..."] }
```

**SSE Events:**

| Type | Payload |
|---|---|
| `progress` | `{ current, total, title }` |
| `error` | `{ url, message }` |
| `done` | `{ file_id, success_count, error_count, errors }` |

---

### `GET /download/{file_id}`

Returns the generated `.docx` file. The file is deleted immediately after retrieval.

---

### `GET /`

Health check. Returns `{ "status": "ok" }`.

---

## Deployment

### Backend — Render.com

Configured via `backend/render.yaml`. Set the `ALLOWED_ORIGINS` environment variable to your frontend URL.

### Frontend — Netlify

Configured via `frontend/netlify.toml`. Set `NEXT_PUBLIC_API_URL` to your Render backend URL in Netlify's environment variable settings.

---

## Project Structure

```
content-scraper/
├── backend/
│   ├── main.py           # FastAPI app, CORS, SSRF protection, file TTL
│   ├── scraper.py        # HTML extraction and sanitization
│   ├── sitemap.py        # Article discovery (sitemap + crawl fallback)
│   ├── exporter.py       # HTML-to-.docx conversion
│   ├── requirements.txt
│   └── render.yaml       # Render.com deploy config
└── frontend/
    ├── app/
    │   ├── page.tsx      # Main wizard (5-step workflow)
    │   └── layout.tsx    # Root layout + password gate
    ├── components/       # UrlModeSelector, SitemapInput, ManualUrlInput,
    │                     # ArticleSelector, ScrapeProgress, DownloadStep,
    │                     # PasswordGate
    ├── lib/api.ts        # API client
    ├── types/index.ts    # TypeScript types
    └── netlify.toml      # Netlify deploy config
```
