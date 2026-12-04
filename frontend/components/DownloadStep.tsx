"use client";

import { useState } from "react";
import { downloadFile } from "@/lib/api";

interface Props {
  fileId: string | null;
  successCount: number;
  errorCount: number;
  failedUrls: string[];
  onReset: () => void;
}

export default function DownloadStep({
  fileId,
  successCount,
  errorCount,
  failedUrls,
  onReset,
}: Props) {
  const [showErrors, setShowErrors] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function handleDownload() {
    if (!fileId) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadFile(fileId);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : String(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-xl mx-auto text-center">
      <div className="flex flex-col items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/morticia-copycat.png"
          alt="A distinguished cat librarian in cat-eye glasses and pearls"
          className="h-36 w-36 rounded-full object-cover shadow-md border-2 border-[#e1deee]"
        />
        <h2 className="text-2xl font-bold text-[#152c5d]">Done!</h2>
        <p className="text-[#6b7a99] text-sm">
          {successCount} article{successCount !== 1 ? "s" : ""} exported
          {errorCount > 0 && ` · ${errorCount} failed`}
        </p>
      </div>

      {fileId ? (
        <>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#152c5d] px-6 py-4 text-lg font-semibold text-white transition hover:bg-[#0e1f44] shadow-md disabled:opacity-60"
          >
            {downloading ? "Downloading…" : "⬇ Download .docx"}
          </button>
          {downloadError && (
            <p className="rounded-lg bg-[#F5ECE8] px-4 py-3 text-sm text-[#8B1A2F]">
              {downloadError}
            </p>
          )}
        </>
      ) : (
        <p className="rounded-lg bg-[#F5ECE8] px-4 py-3 text-sm text-[#8B1A2F]">
          No content was successfully scraped. Please try again.
        </p>
      )}

      <p className="text-xs text-[#8a96b0]">
        Open the .docx file in Google Docs: File → Open → Upload the file.
      </p>

      {errorCount > 0 && (
        <div className="text-left">
          <button
            onClick={() => setShowErrors(!showErrors)}
            className="text-sm text-[#6b7a99] hover:text-[#152c5d]"
          >
            {showErrors ? "Hide" : "Show"} {errorCount} failed URL{errorCount !== 1 ? "s" : ""}
          </button>
          {showErrors && (
            <ul className="mt-2 space-y-1 rounded-xl border border-[#e1deee] bg-white p-4 max-h-40 overflow-y-auto">
              {failedUrls.map((url) => (
                <li key={url} className="text-xs text-[#6b7a99] truncate">
                  {url}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        onClick={onReset}
        className="rounded-xl border border-[#e1deee] bg-white px-6 py-3 text-sm font-medium text-[#152c5d] transition hover:bg-[#f2f0fa]"
      >
        Start Over
      </button>
    </div>
  );
}
