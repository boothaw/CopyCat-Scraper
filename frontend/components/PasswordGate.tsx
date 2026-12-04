"use client";

import { useState, useEffect } from "react";
import { checkSession, login } from "@/lib/api";

// The password is checked by the API server, never in the browser.
export default function PasswordGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    checkSession().then((ok) => {
      setUnlocked(ok);
      setReady(true);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(input);
      setUnlocked(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
      setInput("");
    } finally {
      setSubmitting(false);
    }
  }

  // Avoid flash of lock screen on already-authenticated sessions
  if (!ready) return null;
  if (unlocked) return <>{children}</>;

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm flex flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[#152c5d]">CopyCat Scraper</h1>
          <p className="mt-2 text-sm text-[#6b7a99]">Enter the password to continue.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            type="password"
            value={input}
            onChange={(e) => { setInput(e.target.value); setError(null); }}
            placeholder="Password"
            autoFocus
            className="w-full rounded-xl border border-[#e1deee] bg-white px-4 py-3 text-[#152c5d] placeholder-[#8a96b0] focus:border-[#40beb6] focus:outline-none focus:ring-2 focus:ring-[#40beb6]/30"
          />

          {error && (
            <p className="rounded-lg bg-[#F5ECE8] px-4 py-3 text-sm text-[#8B1A2F]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !input}
            className="rounded-xl bg-[#152c5d] px-6 py-3 font-semibold text-white transition hover:bg-[#0e1f44] disabled:opacity-60"
          >
            {submitting ? "Checking…" : "Unlock"}
          </button>
        </form>
      </div>
    </main>
  );
}
