"use client";

import { useState, useMemo } from "react";
import type { Article, DiscoverResponse } from "@/types";

interface Props {
  articles: Article[];
  method?: DiscoverResponse["method"];
  onScrape: (selected: Article[]) => void;
  onBack: () => void;
}

export default function ArticleSelector({ articles, method, onScrape, onBack }: Props) {
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(articles.map((a) => a.url))
  );
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) return articles;
    const q = search.toLowerCase();
    return articles.filter(
      (a) =>
        (a.title ?? a.url).toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q)
    );
  }, [articles, search]);

  function toggle(url: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(url) ? next.delete(url) : next.add(url);
      return next;
    });
  }

  function selectAll() {
    setChecked(new Set(articles.map((a) => a.url)));
  }

  function deselectAll() {
    setChecked(new Set());
  }

  const selectedCount = checked.size;
  const selectedArticles = articles.filter((a) => checked.has(a.url));

  return (
    <div className="flex flex-col gap-4 w-full max-w-2xl">
      <div>
        <button
          onClick={onBack}
          className="text-sm text-[#6b7a99] hover:text-[#152c5d] flex items-center gap-1"
        >
          ← Back
        </button>
        {method === "crawl" && (
          <p className="mt-3 rounded-lg bg-[#e1deee] px-4 py-2.5 text-sm text-[#152c5d]">
            No sitemap found — results were discovered by crawling the site. Review the list and deselect any non-article pages before scraping.
          </p>
        )}
        <div className="mt-3 flex items-baseline justify-between">
          <h2 className="text-2xl font-bold text-[#152c5d]">
            {articles.length} Article{articles.length !== 1 ? "s" : ""} Found
          </h2>
          <div className="flex gap-3 text-sm">
            <button
              onClick={selectAll}
              className="text-[#152c5d] hover:underline"
            >
              Select all
            </button>
            <span className="text-[#e1deee]">|</span>
            <button
              onClick={deselectAll}
              className="text-[#6b7a99] hover:underline"
            >
              Deselect all
            </button>
          </div>
        </div>
      </div>

      {articles.length > 10 && (
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search articles…"
          className="w-full rounded-xl border border-[#e1deee] bg-white px-4 py-2.5 text-sm text-[#152c5d] placeholder-[#8a96b0] focus:border-[#40beb6] focus:outline-none focus:ring-2 focus:ring-[#40beb6]/30"
        />
      )}

      <div className="max-h-96 overflow-y-auto rounded-xl border border-[#e1deee] divide-y divide-[#e1deee]">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-[#8a96b0]">
            No articles match your search.
          </p>
        ) : (
          filtered.map((article) => (
            <label
              key={article.url}
              className="flex cursor-pointer items-start gap-3 px-4 py-3 bg-white hover:bg-[#f2f0fa] transition"
            >
              <input
                type="checkbox"
                checked={checked.has(article.url)}
                onChange={() => toggle(article.url)}
                className="mt-0.5 h-4 w-4 rounded border-[#e1deee] accent-[#152c5d] cursor-pointer"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#152c5d] truncate">
                  {article.title || article.url}
                </p>
                <p className="text-xs text-[#8a96b0] truncate">
                  {article.title ? article.url : ""}
                  {article.lastmod ? ` · ${article.lastmod.slice(0, 10)}` : ""}
                </p>
              </div>
            </label>
          ))
        )}
      </div>

      <div className="sticky bottom-0 pt-2">
        <button
          onClick={() => onScrape(selectedArticles)}
          disabled={selectedCount === 0}
          className="w-full rounded-xl bg-[#152c5d] px-6 py-3 font-semibold text-white transition hover:bg-[#0e1f44] disabled:opacity-50"
        >
          Scrape {selectedCount} Selected Article{selectedCount !== 1 ? "s" : ""}
        </button>
      </div>
    </div>
  );
}
