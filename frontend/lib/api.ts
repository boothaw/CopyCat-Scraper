import type { DiscoverResponse, SseEvent } from "@/types";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:8000";

const TOKEN_KEY = "copycat_token";

export function getToken(): string | null {
  return typeof window === "undefined" ? null : sessionStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// Session expired or token rejected: drop it and send the user back to the lock screen.
function handleUnauthorized(res: Response): void {
  if (res.status === 401) {
    clearToken();
    window.location.reload();
  }
}

export async function login(password: string): Promise<void> {
  const res = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || `Login failed (${res.status})`);
  }
  const { token } = (await res.json()) as { token: string };
  sessionStorage.setItem(TOKEN_KEY, token);
}

export async function checkSession(): Promise<boolean> {
  if (!getToken()) return false;
  try {
    const res = await fetch(`${API_URL}/auth/check`, { headers: authHeaders() });
    if (res.ok) return true;
    if (res.status === 401) clearToken();
    return false;
  } catch {
    return false;
  }
}

export async function discoverArticles(url: string): Promise<DiscoverResponse> {
  const res = await fetch(`${API_URL}/discover`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ url }),
  });
  handleUnauthorized(res);

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { detail?: string }).detail ||
        `Failed to discover articles (${res.status})`
    );
  }

  return res.json();
}

export function streamScrape(
  urls: string[],
  onEvent: (event: SseEvent) => void,
  onError: (err: Error) => void
): () => void {
  let controller: AbortController | null = new AbortController();

  (async () => {
    try {
      const res = await fetch(`${API_URL}/scrape`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ urls }),
        signal: controller?.signal,
      });
      handleUnauthorized(res);

      if (!res.ok || !res.body) {
        throw new Error(`Scrape request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const payload = JSON.parse(line.slice(6));
              onEvent(payload as SseEvent);
            } catch {
              // ignore malformed lines
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  })();

  return () => {
    controller?.abort();
    controller = null;
  };
}

export async function downloadFile(fileId: string): Promise<void> {
  const res = await fetch(`${API_URL}/download/${fileId}`, { headers: authHeaders() });
  handleUnauthorized(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `scraped-content-${fileId.slice(0, 8)}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
