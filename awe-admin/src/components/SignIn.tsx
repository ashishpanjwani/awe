"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";

export function SignIn() {
  const { signIn, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await signIn(email, password); }
    catch { /* surfaced via the shared error state */ }
    finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-screen">
      {/* The masthead carries the same weight as the sidebar it precedes, so
          signing in feels like entering the tool rather than a gate before it. */}
      <div className="hidden w-[38%] flex-none flex-col justify-between bg-shell p-12 lg:flex">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/awe-mascot.png" alt="Awe" width={72} height={72} className="mb-4" />
          <div className="font-serif text-[32px] text-white">Awe</div>
          <div className="mt-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/50">
            Admin
          </div>
        </div>
        <p className="max-w-xs font-serif text-[22px] leading-snug text-white/80">
          One wonder a day, and nobody sees it until you have.
        </p>
        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
          Internal tool
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-16">
        <form onSubmit={submit} className="w-full max-w-sm animate-fadeUp">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/awe-mascot.png" alt="" width={44} height={44} className="flex-none" />
            <div>
              <div className="font-serif text-[28px] leading-none text-ink">Awe</div>
              <div className="mt-1 eyebrow">Admin</div>
            </div>
          </div>

          <h1 className="mb-1 font-serif text-[30px] leading-tight text-ink">Sign in</h1>
          <p className="mb-7 text-[14.5px] text-muted">
            Generate, review and publish the daily wonder.
          </p>

          <label htmlFor="email" className="eyebrow-sm mb-1.5 block">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="field mb-4"
          />

          <label htmlFor="password" className="eyebrow-sm mb-1.5 block">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="field mb-5"
          />

          {error && (
            <p className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-3 text-[13.5px] text-badink">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !email || !password}
            className="h-12 w-full rounded-full bg-slate font-sans text-[15px] font-semibold text-white transition hover:bg-teal disabled:bg-[#D8CEBC]"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <p className="mt-6 text-[12.5px] leading-relaxed text-muted">
            Accounts are made in the Firebase Console. There is no sign-up here by design —
            this tool has exactly as many users as you give it.
          </p>
        </form>
      </div>
    </div>
  );
}
