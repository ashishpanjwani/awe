"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { GoogleLogo, Spinner } from "./icons";

/// Google refuses to sign anyone in from inside an app's built-in browser
/// (Instagram, Facebook, TikTok and the like), which is where people
/// tapping through from a Reel will be.
function inAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Bytedance|Snapchat|LinkedInApp|Twitter|; wv\)/i.test(
    navigator.userAgent
  );
}

/// Editorial sign-in screen (Stitch `awe_sign_in`). Awe has no guest mode,
/// so signed-out visitors see this on every protected route.
export function SignInView() {
  const { loading, signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [embedded, setEmbedded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEmbedded(inAppBrowser());
  }, []);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError("Couldn't sign in. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {}
  };

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-parchment px-6 py-12 text-ink md:px-10">
      <div className="grid w-full max-w-[1040px] grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        {/* Left: one of the real stories, with the deer on its corner */}
        <div className="flex justify-center">
          <div className="relative pt-10 sm:pt-14">
            <article
              aria-hidden="true"
              className="w-[300px] -rotate-2 overflow-hidden rounded-3xl bg-slate text-parchment shadow-xl sm:w-[380px]"
            >
              <div className="aspect-[16/11] overflow-hidden bg-slate sm:aspect-[4/3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/aurora.jpg" alt="" className="h-full w-full object-cover" />
              </div>
              <div className="flex flex-col gap-2 px-5 pb-6 pt-5 sm:px-6 sm:pb-7 sm:pt-6">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-parchment/80">
                  Sound · Iceland
                </span>
                <h2 className="font-display text-[32px] font-black uppercase leading-[0.92] text-parchment sm:text-[38px]">
                  The sound the sky makes
                </h2>
              </div>
            </article>

            <div className="absolute -right-3 top-0 w-[104px] rotate-6 drop-shadow-lg sm:-right-6 sm:w-[150px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/awe_mascot.png"
                alt="Awe illustrated deer mascot wearing a coral bandana"
                className="h-auto w-full animate-float"
              />
            </div>
          </div>
        </div>

        {/* Right: Wordmark, italic subtitle, Google sign-in & legal links */}
        <div className="mx-auto flex w-full max-w-md flex-col items-start gap-8 lg:mx-0">
          <div className="flex flex-col gap-4">
            <h1 className="font-display text-[48px] font-black leading-none tracking-[-0.02em] text-ink sm:text-[64px]">
              awe
            </h1>
            <p className="font-dmserif text-[19px] italic leading-[1.4] text-body sm:text-[24px]">
              One true, little-known story about the world, every morning.
            </p>
          </div>

          {loading ? (
            <Spinner className="text-ink/60" />
          ) : embedded ? (
            <div className="w-full">
              <p className="font-sans text-[15.5px] leading-relaxed text-muted">
                Google doesn&apos;t allow signing in from inside this app. Open this page in Safari or Chrome to continue.
              </p>
              <button
                type="button"
                onClick={copyLink}
                className="pill-button mt-5 bg-ink text-parchment"
              >
                {copied ? "Link copied" : "Copy link"}
              </button>
            </div>
          ) : (
            <div className="w-full sm:w-auto">
              <button
                type="button"
                onClick={signIn}
                disabled={busy}
                className="inline-flex h-14 w-full min-w-[300px] items-center justify-center gap-4 rounded-full border border-coral/60 bg-white px-8 font-sans text-[15px] font-semibold text-ink shadow-sm transition-colors hover:border-coral hover:bg-surface active:scale-[0.98] disabled:opacity-70 sm:w-auto"
              >
                {busy ? <Spinner size={20} /> : <GoogleLogo size={20} />}
                <span>Continue with Google</span>
              </button>
              {error ? <p className="mt-3 font-sans text-[13.5px] text-error">{error}</p> : null}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
