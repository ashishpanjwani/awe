"use client";

import Link from "next/link";
import { preloadAtlasAmbience, startAtlasAmbience } from "@/lib/atlas-audio";
import { useAuth } from "@/lib/auth";

export type NavSection = "awe" | "unearth" | "atlas" | "me";

const TABS: { key: "awe" | "unearth" | "atlas"; label: string; href: string }[] = [
  { key: "awe", label: "AWE", href: "/" },
  { key: "unearth", label: "UNEARTH", href: "/unearth" },
  { key: "atlas", label: "ATLAS", href: "/atlas" },
];

function initialsFor(name?: string | null, email?: string | null): string {
  const clean = (name ?? "").trim();
  if (clean) {
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0][0].toUpperCase();
  }
  const e = (email ?? "").trim();
  return e ? e[0].toUpperCase() : "A";
}

/// Editorial broadsheet header on parchment (#F6F1E9), adapting to night-sky
/// (#091B26) when Atlas is active. Top nav has AWE, UNEARTH, ATLAS and the
/// reader avatar (which opens /me). Mobile viewports also get a flush 3-tab
/// bottom bar.
export function TopNav({
  active,
  variant = "light",
}: {
  active: NavSection;
  variant?: "light" | "dark";
}) {
  const { user, profile } = useAuth();
  const dark = variant === "dark";
  const initials = initialsFor(profile?.name, profile?.email);

  return (
    <>
      <header
        className={`relative z-30 w-full border-b ${
          dark ? "border-white/15 bg-night text-parchment" : "border-rule bg-parchment text-ink"
        }`}
      >
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-5 py-3.5 md:px-10 md:py-4">
          {/* Left: Deer mascot + wordmark */}
          <Link
            href="/"
            className="group flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/awe_mascot.png"
              alt="Awe mascot"
              className="h-9 w-9 shrink-0 object-contain md:h-10 md:w-10"
            />
            <span
              className={`font-display text-[30px] font-black leading-none tracking-tight md:text-[34px] ${
                dark ? "text-parchment" : "text-ink"
              }`}
            >
              awe
            </span>
          </Link>

          {/* Right: Desktop Section Index + Reader Avatar (/me) */}
          <div className="flex items-center gap-7">
            <nav aria-label="Primary sections" className="hidden items-center gap-8 md:flex">
              {TABS.map((tab) => {
                const isActive = tab.key === active;
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    onPointerEnter={() => {
                      if (tab.key === "atlas") preloadAtlasAmbience();
                    }}
                    onFocus={() => {
                      if (tab.key === "atlas") preloadAtlasAmbience();
                    }}
                    onClick={() => {
                      if (tab.key === "atlas") void startAtlasAmbience().catch(() => {});
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative py-1 font-condensed text-[20px] font-black uppercase leading-none tracking-[0.02em] transition-colors duration-150 active:scale-[0.97] ${
                      isActive
                        ? dark
                          ? "text-parchment"
                          : "text-ink"
                        : dark
                          ? "text-white/65 hover:text-parchment"
                          : "text-muted hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mb-1 block h-[3px] w-full origin-center transition-all duration-200 ease-out ${
                        isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                      } ${dark ? "bg-parchment" : "bg-coral"}`}
                    />
                    <span>{tab.label}</span>
                    <span
                      aria-hidden="true"
                      className={`mt-1 block h-[3px] w-full origin-center transition-all duration-200 ease-out ${
                        isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                      } ${dark ? "bg-parchment" : "bg-coral"}`}
                    />
                  </Link>
                );
              })}
            </nav>

            {user ? (
              <Link
                href="/me"
                aria-label="Your profile"
                aria-current={active === "me" ? "page" : undefined}
                className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border font-mono text-[11px] font-medium uppercase transition-colors ${
                  active === "me"
                    ? "border-2 border-coral ring-2 ring-coral/25"
                    : dark
                      ? "border-white/25 bg-night-glass text-parchment hover:border-parchment"
                      : "border-rule bg-surface text-ink hover:border-ink"
                }`}
              >
                {profile?.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.photoUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {/* Mobile bottom section index */}
      <nav
        aria-label="Mobile sections"
        className={`fixed inset-x-0 bottom-0 z-40 border-t-2 pb-[max(env(safe-area-inset-bottom),12px)] md:hidden ${
          dark ? "border-white/20 bg-night" : "border-ink bg-parchment"
        }`}
      >
        <div className="grid grid-cols-3 px-2">
          {TABS.map((tab) => {
            const isActive = tab.key === active;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                onPointerDown={() => {
                  if (tab.key === "atlas") preloadAtlasAmbience();
                }}
                onClick={() => {
                  if (tab.key === "atlas") void startAtlasAmbience().catch(() => {});
                }}
                aria-current={isActive ? "page" : undefined}
                className="relative flex flex-col items-center pb-[15px] pt-[18px]"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-[-2px] h-[4px] w-3/5 rounded-b-[3px] transition-colors ${
                    isActive ? (dark ? "bg-parchment" : "bg-coral") : "bg-transparent"
                  }`}
                />
                <span
                  className={`font-display text-[19px] font-black uppercase leading-none tracking-[0.04em] ${
                    isActive
                      ? dark
                        ? "text-parchment"
                        : "text-ink"
                      : dark
                        ? "text-white/60"
                        : "text-muted"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
