"use client";

import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";
import { useAuth } from "@/lib/auth";
import { GoogleLogo, Spinner } from "./icons";

/// The app's modal bottom sheets. On a phone they rise from the bottom
/// edge; on a wider screen the same sheet sits centred as a dialog.
///
/// openSheet resolves with whatever the sheet passes to `close`, or
/// undefined if the reader dismisses it, so callers can await a sheet the
/// way the app awaits showModalBottomSheet.

type Render = (close: (value?: unknown) => void) => ReactNode;

interface SheetApi {
  openSheet: <T>(render: (close: (value?: T) => void) => ReactNode, opts?: { tone?: string }) => Promise<T | undefined>;
  /// Resolves true at once if signed in; otherwise primes the reader with
  /// headline/body and signs them in right there, so the caller can finish
  /// the action they started. False if they dismiss it.
  requireLogin: (copy: { headline: string; body: string }) => Promise<boolean>;
}

const Ctx = createContext<SheetApi | null>(null);

interface Open {
  id: number;
  render: Render;
  resolve: (v: unknown) => void;
  tone: string;
}

export function SheetProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const { user } = useAuth();
  const userRef = useRef(user);
  userRef.current = user;
  const seq = useRef(0);

  const openSheet = useCallback<SheetApi["openSheet"]>((render, opts) => {
    return new Promise((resolve) => {
      setOpen({
        id: ++seq.current,
        render: render as Render,
        resolve: resolve as (v: unknown) => void,
        tone: opts?.tone ?? "#F6F1E9",
      });
    });
  }, []);

  const close = useCallback((value?: unknown) => {
    setOpen((cur) => {
      cur?.resolve(value);
      return null;
    });
  }, []);

  const requireLogin = useCallback<SheetApi["requireLogin"]>(
    async ({ headline, body }) => {
      if (userRef.current) return true;
      const r = await openSheet<boolean>((done) => <LoginSheet headline={headline} body={body} onDone={done} />);
      return r === true;
    },
    [openSheet]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  return (
    <Ctx.Provider value={{ openSheet, requireLogin }}>
      {children}
      {open ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
          <button
            aria-label="Close"
            className="absolute inset-0 animate-veil cursor-default bg-black/40"
            onClick={() => close()}
          />
          <div
            key={open.id}
            role="dialog"
            aria-modal="true"
            className="relative max-h-[92dvh] w-full animate-sheetUp overflow-y-auto rounded-t-[22px] pb-[env(safe-area-inset-bottom)] shadow-2xl md:max-w-[480px] md:rounded-[22px] md:pb-0"
            style={{ background: open.tone }}
          >
            <div className="flex justify-center pt-3 md:hidden">
              <span className="h-1 w-10 rounded-full bg-[#DED3C0]" />
            </div>
            {open.render(close)}
          </div>
        </div>
      ) : null}
    </Ctx.Provider>
  );
}

export function useSheets(): SheetApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSheets must be used inside SheetProvider");
  return v;
}

function LoginSheet({ headline, body, onDone }: { headline: string; body: string; onDone: (v?: boolean) => void }) {
  const { user, signInWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Closed by the auth state flipping, not by the sign-in call returning,
  // so the sheet only goes once the rest of the page has caught up.
  useEffect(() => {
    if (user) onDone(true);
  }, [user, onDone]);

  const signIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const ok = await signInWithGoogle();
      if (!ok) setLoading(false);
    } catch {
      setLoading(false);
      setError("Couldn't sign in. Try again.");
    }
  };

  return (
    <div className="px-7 pb-7 pt-5 md:pt-7">
      <h2 className="font-serif text-[22px] font-semibold text-ink">{headline}</h2>
      <p className="mt-2.5 font-sans text-[15px] leading-relaxed text-secondary">{body}</p>
      <button onClick={signIn} disabled={loading} className="pill-button mt-6 bg-coral text-white shadow-[0_4px_16px_rgba(255,107,74,0.25)]">
        {loading ? <Spinner size={20} /> : <GoogleLogo />}
        {loading ? "Signing in..." : "Continue with Google"}
      </button>
      {error ? <p className="mt-3 text-center font-sans text-[13px] text-error">{error}</p> : null}
    </div>
  );
}
