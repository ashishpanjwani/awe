"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { ArchiveSkeleton } from "@/components/Skeletons";
import { SmoothImage } from "@/components/SmoothImage";
import { TopNav } from "@/components/TopNav";
import { BookmarkIcon, LockIcon, SwapIcon } from "@/components/icons";
import { loadAtlas } from "@/lib/atlas";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, categoryColor, categoryLabel, categoryLabelColor } from "@/lib/categories";
import { parseDayKey } from "@/lib/days";
import { warmStoryColors } from "@/lib/dominant-color";
import { saveArchiveView, takeArchiveView, type ArchiveView } from "@/lib/local";
import { thumb } from "@/lib/thumb";
import { EMPTY_USER_STATE, type Wonder, type WonderUserState } from "@/lib/types";
import { getUserState, subscribeUserState } from "@/lib/user-state";
import { FREE_TRAIL } from "@/lib/wonders";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const PAGE_SIZE = 24;

function PastWondersContent() {
  const { user, isPremium, premiumKnown } = useAuth();
  // Reading the whole archive is Premium. A free reader can still look
  // through it: the newest FREE_TRAIL read in full, older ones open as
  // teasers, and search and filters stay Premium. Decided only once
  // premium is known, never on the early guess.
  const locked = premiumKnown && !isPremium;
  const [wonders, setWonders] = useState<Wonder[] | null>(null);
  const [userState, setUserState] = useState<WonderUserState>(EMPTY_USER_STATE);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [newestFirst, setNewestFirst] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // Set when returning from a story: the filters come back straight away,
  // the scroll position once the rows are on the page.
  const restore = useRef<ArchiveView | null>(null);

  useEffect(() => {
    const view = takeArchiveView();
    if (!view) return;
    restore.current = view;
    setCategory(view.category);
    setQuery(view.query);
    setNewestFirst(view.newestFirst);
    setVisibleCount(view.visibleCount);
  }, []);

  useEffect(() => {
    const view = restore.current;
    if (!wonders || !view) return;
    restore.current = null;
    requestAnimationFrame(() => window.scrollTo({ top: view.scrollY }));
  }, [wonders]);

  const rememberView = () =>
    saveArchiveView({ category, query, newestFirst, visibleCount, scrollY: window.scrollY });

  useEffect(() => {
    if (!user || !premiumKnown) return;
    let live = true;
    loadAtlas().then((a) => live && setWonders(a));
    getUserState().then((s) => live && setUserState(s));
    const unsub = subscribeUserState(setUserState);
    return () => {
      live = false;
      unsub();
    };
  }, [user, premiumKnown]);

  const freeIds = useMemo(() => new Set((wonders ?? []).slice(0, FREE_TRAIL).map((w) => w.id)), [wonders]);
  const keptIds = useMemo(() => new Set(userState.savedWonderIds), [userState.savedWonderIds]);

  const filtered = useMemo(() => {
    if (!wonders) return [];
    const q = query.trim().toLowerCase();
    const list = wonders.filter((w) => {
      if (category !== "all" && w.category !== category) return false;
      if (!q) return true;
      return [w.title, w.subtitle, w.place.name, w.place.region, w.place.country, ...w.tags].some((s) =>
        s.toLowerCase().includes(q)
      );
    });
    return newestFirst ? list : [...list].reverse();
  }, [wonders, category, query, newestFirst]);

  const shown = filtered.slice(0, visibleCount);
  const hasMore = shown.length < filtered.length;

  return (
    <div className="min-h-dvh bg-parchment pb-24 text-ink md:pb-16">
      <TopNav active="unearth" />

      <main className="w-full">
        {/* 1. EDITORIAL HEADER */}
        <section aria-label="Archive Header" className="mx-auto flex max-w-[960px] flex-col gap-6 px-5 pb-8 pt-8 md:px-10 md:pt-10">
          <div>
            <Link
              href="/unearth"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-deepcoral"
            >
              ← BACK TO UNEARTH
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-deepcoral">
                THE ARCHIVE
              </span>
              <h1 className="font-condensed text-[46px] font-black uppercase leading-[0.88] tracking-[-0.02em] text-ink lg:text-[60px]">
                EVERY DAY, A STORY
              </h1>
            </div>

            {locked ? null : (
              <div className="w-full md:w-[300px]">
                <label htmlFor="archive-search" className="sr-only">
                  Search archive
                </label>
                <input
                  id="archive-search"
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Search title, place, country..."
                  className="w-full rounded-full border border-rule bg-white px-5 py-2.5 font-sans text-[14.5px] text-ink outline-none placeholder:text-muted focus:border-ink"
                />
              </div>
            )}
          </div>

          {/* Filter Chips & Sort Toggle (Premium); free readers see what's open to them */}
          {locked ? (
            <Link
              href="/paywall"
              className="group flex items-center justify-between gap-4 rounded-2xl border border-ink bg-ink px-5 py-4 text-parchment transition-transform duration-200 ease-out hover:-translate-y-0.5"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-coral text-ink">
                  <LockIcon size={15} />
                </span>
                <span className="font-sans text-[14.5px] leading-[1.45] text-parchment/85">
                  The newest {FREE_TRAIL} are yours to read. Older stories open as a preview.
                </span>
              </span>
              <span className="hidden shrink-0 font-sans text-[14px] font-semibold text-coral group-hover:text-parchment sm:inline">
                Read them all with Premium →
              </span>
            </Link>
          ) : (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter archive by category">
                <button
                  type="button"
                  onClick={() => {
                    setCategory("all");
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-pressed={category === "all"}
                  className={`rounded-full border px-4 py-1.5 font-sans text-[13.5px] font-semibold transition-colors ${
                    category === "all"
                      ? "border-ink bg-ink text-parchment"
                      : "border-rule bg-white text-ink hover:border-ink hover:bg-surface"
                  }`}
                >
                  All
                </button>
                {CATEGORIES.map((c) => {
                  const on = category === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCategory(on ? "all" : c);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      aria-pressed={on}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-sans text-[13.5px] font-semibold transition-colors ${
                        on
                          ? "border-ink bg-ink text-parchment"
                          : "border-rule bg-white text-ink hover:border-ink hover:bg-surface"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: categoryColor(c) }}
                        aria-hidden="true"
                      />
                      <span>{categoryLabel(c)}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setNewestFirst((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1.5 self-start font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-ink sm:self-auto"
              >
                <SwapIcon size={16} />
                <span>{newestFirst ? "Newest first" : "Oldest first"}</span>
              </button>
            </div>
          )}
        </section>

        {/* 2. CHRONOLOGICAL ARCHIVE LIST */}
        <section aria-label="Archive List" className="mx-auto max-w-[960px] px-5 pb-12 md:px-10">
          <div className="border-t-2 border-ink pt-2">
            {!wonders ? (
              <ArchiveSkeleton />
            ) : shown.length === 0 ? (
              <div className="py-16 text-center">
                <p className="font-serif text-[22px] text-ink">No wonders match—yet</p>
                <p className="mt-2 font-sans text-[15px] text-muted">
                  Try a different category or search term.
                </p>
              </div>
            ) : (
              <>
                <ol className="divide-y divide-rule">
                  {shown.map((w) => (
                    <ArchiveRow
                      key={w.id}
                      wonder={w}
                      isKept={keptIds.has(w.id)}
                      locked={locked && !freeIds.has(w.id)}
                      onOpen={rememberView}
                    />
                  ))}
                </ol>

                <div className="flex justify-center pt-8">
                  {hasMore ? (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                      className="rounded-full border border-ink bg-white px-7 py-3 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:bg-ink hover:text-parchment"
                    >
                      Load more wonders
                    </button>
                  ) : (
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                      That&apos;s the whole archive · {filtered.length} {filtered.length === 1 ? "wonder" : "wonders"}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function ArchiveRow({
  wonder,
  isKept,
  locked,
  onOpen,
}: {
  wonder: Wonder;
  isKept: boolean;
  locked: boolean;
  onOpen: () => void;
}) {
  const d = parseDayKey(wonder.id);
  const mon = d ? MONTHS[d.getMonth()] : "";
  const day = d ? String(d.getDate()).padStart(2, "0") : "";
  const year = d ? String(d.getFullYear()) : "";
  const location = [wonder.place.name, wonder.place.country].filter(Boolean).join(", ");

  return (
    <li>
      <Link
        href={`/wonder/daily?id=${encodeURIComponent(wonder.id)}&from=archive`}
        onClick={onOpen}
        onPointerEnter={() => warmStoryColors(wonder.imageUrl)}
        onPointerDown={() => warmStoryColors(wonder.imageUrl)}
        className="group -mx-2 flex items-center gap-4 rounded px-2 py-4 transition-colors hover:bg-surface/50 md:gap-6 md:py-5"
      >
        {/* Date column */}
        <div className="flex w-11 shrink-0 flex-col items-center text-center">
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em]"
            style={{ color: categoryLabelColor(wonder.category) }}
          >
            {mon}
          </span>
          <span className="font-condensed text-[30px] font-black leading-none text-ink">
            {day}
          </span>
          <span className="font-mono text-[9px] tracking-[0.06em] text-muted">{year}</span>
        </div>

        {/* Thumbnail */}
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-rule bg-surface md:h-[72px] md:w-[72px]">
          {wonder.imageUrl ? (
            <SmoothImage
              src={thumb(wonder.imageUrl, 256)}
              alt={wonder.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: `linear-gradient(135deg, ${categoryColor(wonder.category)}66, ${categoryColor(wonder.category)})`,
              }}
            />
          )}
        </div>

        {/* Text */}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: categoryColor(wonder.category) }}
              aria-hidden="true"
            />
            <span
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em]"
              style={{ color: categoryLabelColor(wonder.category) }}
            >
              {categoryLabel(wonder.category)}
            </span>
          </div>
          <h2 className="font-condensed text-[24px] font-black uppercase leading-[0.94] text-ink group-hover:text-deepcoral md:text-[26px]">
            {wonder.title}
          </h2>
          {location ? (
            <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted">
              {location}
            </p>
          ) : null}
        </div>

        {isKept ? (
          <BookmarkIcon size={18} className="shrink-0 text-gold" title="Kept" />
        ) : locked ? (
          <LockIcon size={16} className="shrink-0 text-muted group-hover:text-deepcoral" title="Premium" />
        ) : (
          <span className="hidden shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-muted group-hover:text-deepcoral sm:inline">
            Read →
          </span>
        )}
      </Link>
    </li>
  );
}

export default function PastWondersPage() {
  return (
    <AuthGate>
      <PastWondersContent />
    </AuthGate>
  );
}
