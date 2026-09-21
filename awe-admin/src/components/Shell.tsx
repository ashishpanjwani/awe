"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { AppStateProvider, useAppState } from "@/lib/app-state";
import { SignIn } from "@/components/SignIn";

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading, signOut } = useAuth();

  if (loading) {
    return (
      <Centered>
        <i className="fa-solid fa-circle-notch animate-spin text-lg text-muted" />
      </Centered>
    );
  }

  if (!user) return <SignIn />;
  if (!isAdmin) return <NotAuthorised email={user.email} uid={user.uid} onSignOut={signOut} />;

  return (
    <AppStateProvider>
      <div className="flex min-h-screen">
        <Sidebar email={user.email} onSignOut={signOut} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AppStateProvider>
  );
}

function Sidebar({ email, onSignOut }: { email: string | null; onSignOut: () => void }) {
  const pathname = usePathname();
  const { latestBatchId, failedCount, openCount } = useAppState();

  const items = [
    { href: "/", label: "Runway", icon: "fa-solid fa-gauge-high", badge: 0, match: (p: string) => p === "/" },
    {
      href: latestBatchId ? `/batch/${latestBatchId}` : "/",
      label: "This batch",
      icon: "fa-solid fa-layer-group",
      badge: openCount,
      match: (p: string) => p.startsWith("/batch"),
    },
    { href: "/failed", label: "Failed", icon: "fa-solid fa-triangle-exclamation", badge: failedCount, match: (p: string) => p.startsWith("/failed") },
    { href: "/films", label: "Films", icon: "fa-solid fa-film", badge: 0, match: (p: string) => p.startsWith("/films") },
  ];

  return (
    <aside className="sticky top-0 hidden h-screen w-[210px] flex-none flex-col bg-shell p-[22px_14px] sm:flex">
      <div className="px-2 pb-[22px]">
        <Link href="/" className="flex items-center gap-2.5 hover:opacity-90">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/awe-mascot.png" alt="" width={34} height={34} className="flex-none" />
          <span>
            <span className="block font-serif text-2xl leading-none text-white">Awe</span>
            <span className="mt-[3px] block font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/50">
              Admin
            </span>
          </span>
        </Link>
      </div>

      <nav className="flex flex-col gap-0.5">
        {items.map((n) => {
          const active = n.match(pathname) || (pathname.startsWith("/draft") && n.href === "/");
          return (
            <Link
              key={n.label}
              href={n.href}
              className={`flex h-10 items-center gap-3 rounded-[9px] px-3 font-sans text-sm font-semibold transition ${
                active ? "bg-white/[.14] text-white" : "text-white/60 hover:text-white"
              }`}
            >
              <i className={`${n.icon} w-4 text-[13px] ${active ? "text-white" : "text-white/50"}`} />
              <span className="flex-1 text-left">{n.label}</span>
              {n.badge > 0 && (
                <span className={`rounded-[9px] px-[7px] py-0.5 font-mono text-[10.5px] font-semibold text-white ${active ? "bg-white/20" : "bg-white/10"}`}>
                  {n.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="flex-1" />

      <div className="border-t border-white/[.12] px-2.5 pb-12 pt-3.5">
        <div className="mb-1 font-mono text-[11px] text-white/45">Signed in</div>
        <div className="break-all font-sans text-[12.5px] text-white/80">{email}</div>
        <button onClick={onSignOut} className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/45 hover:text-white">
          Sign out
        </button>
      </div>
    </aside>
  );
}

function NotAuthorised({ email, uid, onSignOut }: { email: string | null; uid: string; onSignOut: () => void }) {
  return (
    <Centered>
      <div className="w-full max-w-md animate-fadeUp">
        <h1 className="mb-2 font-serif text-[28px] text-ink">Not on the list</h1>
        <p className="mb-5 text-[14.5px] text-muted">
          Signed in as <span className="font-mono text-[13px] text-ink">{email}</span>, but there is
          no admin record for this account.
        </p>
        <div className="card p-5 text-left">
          <div className="eyebrow-sm mb-2.5">To grant access</div>
          <p className="text-[14px] leading-relaxed text-body">
            In the Firebase Console, add a document to the{" "}
            <code className="rounded bg-pill px-1 font-mono text-[12px]">admins</code> collection
            with this exact document ID:
          </p>
          <p className="my-3 break-all rounded-lg bg-cream px-3 py-2.5 font-mono text-[12.5px] text-ink">
            {uid}
          </p>
          <p className="text-[13px] leading-relaxed text-muted">
            Any field will do. This page unlocks the moment the document exists — no need to sign
            in again.
          </p>
        </div>
        <button onClick={onSignOut} className="mt-6 font-mono text-[10px] uppercase tracking-[0.16em] text-muted hover:text-teal">
          Sign out
        </button>
      </div>
    </Centered>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">{children}</div>;
}

/// Shared page frame: the mockup's 34px/38px gutter and capped measure.
export function Page({ children, max = "max-w-[1080px]" }: { children: React.ReactNode; max?: string }) {
  return <div className={`px-6 pb-16 pt-8 sm:px-[38px] sm:pt-[34px] ${max}`}>{children}</div>;
}
