"use client";

import { useState } from "react";
import { discoverArticles } from "@/lib/api";
import type { Article, DiscoverResponse } from "@/types";

interface Props {
  onDiscovered: (articles: Article[], method: DiscoverResponse["method"]) => void;
  onBack: () => void;
}

export default function SitemapInput({ onDiscovered, onBack }: Props) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await discoverArticles(url.trim());
      onDiscovered(data.articles, data.method);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-xl">
      <div>
        <button
          onClick={onBack}
          className="text-sm text-[#6b7a99] hover:text-[#152c5d] flex items-center gap-1"
        >
          ← Back
        </button>
        <h2 className="mt-3 text-2xl font-bold text-[#152c5d]">
          Discover Articles
        </h2>
        <p className="mt-1 text-[#6b7a99] text-sm">
          Enter a website homepage URL. We'll find the sitemap and list all
          articles automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          required
          className="w-full rounded-xl border border-[#e1deee] bg-white px-4 py-3 text-[#152c5d] placeholder-[#8a96b0] focus:border-[#40beb6] focus:outline-none focus:ring-2 focus:ring-[#40beb6]/30"
        />

        {error && (
          <p className="rounded-lg bg-[#F5ECE8] px-4 py-3 text-sm text-[#8B1A2F]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#152c5d] px-6 py-3 font-semibold text-white transition hover:bg-[#0e1f44] disabled:opacity-50"
        >
          {loading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Discovering articles…
            </>
          ) : (
            "Find Articles"
          )}
        </button>
      </form>
    </div>
  );
}
