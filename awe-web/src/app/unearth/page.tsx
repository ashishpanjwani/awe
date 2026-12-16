"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { CollectionsSkeleton, TrailSkeleton } from "@/components/Skeletons";
import { SmoothImage } from "@/components/SmoothImage";
import { TopNav } from "@/components/TopNav";
import { LockIcon } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { categoryColor, categoryLabel } from "@/lib/categories";
import { localDayKey } from "@/lib/days";
import { hasReturnScroll, saveReturnScroll, takeReturnScroll } from "@/lib/local";
import { thumb } from "@/lib/thumb";
import { warmStoryColors } from "@/lib/dominant-color";
import type { Wonder, WonderCollection } from "@/lib/types";
import { getCollections, getReadyWonderCount, getWonderTrail } from "@/lib/wonders";

const TRAIL_LIMIT = 12;
/// The app's trail heights (library_tab_screen.dart), cycled card by card.
const MOBILE_HEIGHTS = [240, 200, 220, 190, 250, 210];
const HEIGHT_PATTERN = ["h-[380px]", "h-[280px]", "h-[310px]", "h-[350px]", "h-[300px]", "h-[340px]"];

/// What Unearth last showed, kept for the tab and the day, so coming back
/// from a story draws the page at once (same cards, same height) instead of
/// loading it again behind skeletons.
let shown: { day: string; trail: Wonder[]; count: number; collections: WonderCollection[] } | null = null;

function UnearthContent() {
  const { user, isPremium, premiumKnown } = useAuth();
  const memo = shown?.day === localDayKey() ? shown : null;
  const [trail, setTrail] = useState<Wonder[] | null>(memo?.trail ?? null);
  // The cards fade up on every visit, except coming back from a story or
  // collection opened here, where the page should look as it was left.
  const [fresh] = useState(() => !hasReturnScroll("unearth"));
  const [totalCount, setTotalCount] = useState<number>(memo?.count ?? 0);
  const [collections, setCollections] = useState<WonderCollection[] | null>(memo?.collections ?? null);

  useEffect(() => {
    if (!user || memo) return;
    let live = true;
    Promise.all([getWonderTrail(TRAIL_LIMIT), getReadyWonderCount(), getCollections()]).then(
      ([t, count, cols]) => {
        if (!live) return;
        const total = count || t.length;
        setTrail(t);
        setTotalCount(total);
        setCollections(cols);
        if (t.length) shown = { day: localDayKey(), trail: t, count: total, collections: cols };
      }
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Back from a story or collection opened here: return to the same spot
  // once both lists are on the page (every card has a fixed height).
  const returnTo = useRef<number | null>(null);
  useEffect(() => {
    // Only ever set, never cleared here: in development React runs this
    // twice, and the second read finds the position already taken.
    const y = takeReturnScroll("unearth");
    if (y !== null) returnTo.current = y;
  }, []);
  useEffect(() => {
    const y = returnTo.current;
    if (!trail || !collections || y === null) return;
    returnTo.current = null;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  }, [trail, collections]);

  const todayId = localDayKey();

  /// Laid out the way the app's masonry grid does it: each card goes to
  /// whichever column is shorter so far.
  const mobileColumns = useMemo(() => {
    const cols: { wonder: Wonder; idx: number; height: number }[][] = [[], []];
    const heights = [0, 0];
    (trail ?? []).forEach((wonder, idx) => {
      const height = MOBILE_HEIGHTS[idx % MOBILE_HEIGHTS.length];
      const c = heights[1] < heights[0] ? 1 : 0;
      cols[c].push({ wonder, idx, height });
      heights[c] += height + 14;
    });
    return cols;
  }, [trail]);

  const columns = useMemo(() => {
    const cols: { wonder: Wonder; idx: number }[][] = [[], [], [], []];
    (trail ?? []).forEach((wonder, idx) => cols[idx % 4].push({ wonder, idx }));
    return cols;
  }, [trail]);

  return (
    <div className="min-h-dvh bg-parchment text-ink">
      <TopNav active="unearth" />

      <main className="w-full">
        {/* 1. PAGE HEADER */}
        <section aria-label="Unearth Header" className="mx-auto flex max-w-[1280px] flex-col gap-2 px-5 pb-8 pt-10 md:px-10 md:pt-12">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-deepcoral">
            UNEARTH
          </span>
          <h1 className="font-condensed text-[46px] font-black uppercase leading-[0.88] tracking-[-0.02em] text-ink lg:text-[64px]">
            YOUR WORLD OF WONDER
          </h1>
        </section>

        {/* 2. WONDER TRAIL (Recent 12 + See More -> /wonder/past) */}
        <section aria-label="Wonder Trail" className="mx-auto max-w-[1280px] px-5 pb-14 md:px-10 md:pb-16">
          <div className="flex flex-col gap-8 border-t-2 border-ink pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="font-condensed text-[30px] font-black uppercase leading-[0.88] text-ink lg:text-[36px]">
                WONDER TRAIL
              </h2>
              <span className="font-mono text-[11px] font-medium uppercase tabular-nums tracking-[0.12em] text-muted">
                {totalCount ? `${totalCount} WONDERS` : ""}
              </span>
            </div>

            {!trail ? (
              <TrailSkeleton />
            ) : (
              <>
                {/* Desktop 4-column staggered masonry */}
                <div className={`hidden grid-cols-4 items-start gap-6 lg:grid ${fresh ? "animate-fadeUp" : ""}`}>
                  {columns.map((col, ci) => (
                    <div key={ci} className="flex flex-col gap-6">
                      {col.map(({ wonder, idx }) => (
                        <TrailCard
                          key={wonder.id}
                          wonder={wonder}
                          dayNumber={Math.max(1, totalCount - idx)}
                          isToday={wonder.id === todayId}
                          heightClass={HEIGHT_PATTERN[(idx + ci) % HEIGHT_PATTERN.length]}
                        />
                      ))}
                    </div>
                  ))}
                </div>

                {/* Phones and tablets: the app's two-column staggered grid */}
                <div className="flex items-start gap-3.5 lg:hidden">
                  {mobileColumns.map((col, ci) => (
                    <div key={ci} className="flex min-w-0 flex-1 flex-col gap-3.5">
                      {col.map(({ wonder, idx, height }) => (
                        <CompactTrailCard
                          key={wonder.id}
                          wonder={wonder}
                          dayNumber={Math.max(1, totalCount - idx)}
                          height={height}
                        />
                      ))}
                    </div>
                  ))}
                </div>

                {trail.length > 0 && premiumKnown ? (
                  <ArchiveDoor count={totalCount} isPremium={isPremium} />
                ) : null}
              </>
            )}
          </div>
        </section>

        {/* 3. COLLECTIONS: a linen band, set apart from the trail, with each
            collection as a numbered volume on a shelf. */}
        <section id="collections" aria-label="Collections" className="bg-surface text-ink md:rounded-t-[28px]">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-5 pb-32 pt-12 md:px-10 md:pb-20 md:pt-16">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                CURATED SETS{collections ? ` · ${collections.length} VOLUMES` : ""}
              </span>
              <h2 className="font-condensed text-[46px] font-black uppercase leading-[0.88] tracking-[-0.02em] lg:text-[64px]">
                COLLECTIONS
              </h2>
            </div>

            {!collections ? (
              <CollectionsSkeleton />
            ) : (
              <div
                className={`no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 lg:grid-cols-3 ${
                  fresh ? "animate-fadeUp" : ""
                }`}
              >
                {collections.map((c, i) => (
                  <CollectionVolume key={c.id} collection={c} number={i + 1} locked={!c.isFree && !isPremium} />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

/// One collection as a volume: a tall cover with a spine in its category's
/// colour, its number, and a seal when it's Premium. Hovering lifts it and
/// brings up the description.
function CollectionVolume({ collection: c, number, locked }: { collection: WonderCollection; number: number; locked: boolean }) {
  const href = locked ? "/paywall" : `/collection?id=${encodeURIComponent(c.id)}`;
  const spine = categoryColor(c.category);
  return (
    <Link
      href={href}
      onClick={() => saveReturnScroll("unearth")}
      className="group relative block aspect-[4/5] w-[78%] shrink-0 snap-start overflow-hidden rounded-lg bg-slate shadow-[0_22px_40px_-22px_rgba(74,53,37,0.55)] transition-transform duration-300 ease-out hover:-translate-y-1.5 active:scale-[0.99] sm:w-[46%] md:w-auto"
    >
      {c.coverImageUrl ? (
        <SmoothImage
          src={thumb(c.coverImageUrl, 640)}
          alt={c.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
        />
      ) : (
        <div className="h-full w-full" style={{ background: `linear-gradient(135deg, ${spine}66, #1D4257)` }} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/10" aria-hidden="true" />
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: spine }} aria-hidden="true" />

      <div className="absolute inset-x-6 top-5 flex items-start justify-between gap-3">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-parchment/85">
          VOL. {String(number).padStart(2, "0")}
        </span>
        {c.isFree ? (
          <span className="rounded-full bg-sage px-3 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#0F0D0B]">
            FREE
          </span>
        ) : locked ? (
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-coral text-ink shadow-[0_4px_14px_rgba(0,0,0,0.35)]"
            title="Premium"
          >
            <LockIcon size={15} />
            <span className="sr-only">Premium</span>
          </span>
        ) : null}
      </div>

      <div className="absolute inset-x-6 bottom-6 flex flex-col gap-2">
        <h3 className="font-condensed text-[34px] font-black uppercase leading-[0.9] text-parchment md:text-[38px]">
          {c.title}
        </h3>
        <p className="font-dmserif text-[17px] italic leading-[1.35] text-parchment/85">{c.subtitle}</p>
        <p className="line-clamp-3 max-h-0 overflow-hidden font-sans text-[14px] leading-[1.5] text-parchment/75 opacity-0 transition-all duration-300 ease-out group-hover:max-h-24 group-hover:opacity-100">
          {c.description}
        </p>
        <span className="mt-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-parchment/70">
          {c.wonderIds.length} WONDERS{locked ? " · PREMIUM" : ""}
        </span>
      </div>
    </Link>
  );
}

/// The way into the full archive. Premium readers get a plain link; everyone
/// else sees that it's Premium before they tap, and goes to the paywall.
function ArchiveDoor({ count, isPremium }: { count: number; isPremium: boolean }) {
  const onOpen = () => saveReturnScroll("unearth");

  if (isPremium) {
    return (
      <div className="flex justify-center pt-2">
        <Link
          href="/wonder/past"
          onClick={onOpen}
          className="inline-flex items-center gap-2 rounded-full border border-ink bg-white px-7 py-3 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:bg-ink hover:text-parchment"
        >
          See all {count} wonders →
        </Link>
      </div>
    );
  }

  return (
    <Link
      href="/paywall"
      onClick={onOpen}
      className="group mt-2 flex flex-col gap-5 rounded-lg border border-ink bg-ink p-6 text-parchment transition-transform duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.99] sm:flex-row sm:items-center sm:justify-between md:p-8"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-ink">
          <LockIcon size={18} />
        </span>
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-parchment/70">
            PREMIUM · THE ARCHIVE
          </span>
          <span className="font-condensed text-[28px] font-black uppercase leading-[0.9] md:text-[32px]">
            SEE ALL {count} WONDERS
          </span>
          <span className="font-sans text-[14.5px] text-parchment/75">
            Every story ever told on Awe, searchable by place and category.
          </span>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-coral px-6 py-3 font-sans text-[14.5px] font-semibold text-ink transition-colors group-hover:bg-deepcoral group-hover:text-white sm:self-auto">
        Unlock with Premium
      </span>
    </Link>
  );
}

function TrailCard({
  wonder,
  dayNumber,
  isToday,
  heightClass,
}: {
  wonder: Wonder;
  dayNumber: number;
  isToday: boolean;
  heightClass: string;
}) {
  return (
    <Link
      href={`/wonder/daily?id=${encodeURIComponent(wonder.id)}`}
      onClick={() => saveReturnScroll("unearth")}
      onPointerEnter={() => warmStoryColors(wonder.imageUrl)}
      onPointerDown={() => warmStoryColors(wonder.imageUrl)}
      className={`group relative block ${heightClass} overflow-hidden rounded-lg border border-rule bg-slate transition-transform duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.99]`}
    >
      {wonder.imageUrl ? (
        <SmoothImage
          src={thumb(wonder.imageUrl, 640)}
          alt={wonder.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div
          className="h-full w-full"
          style={{
            background: `linear-gradient(135deg, ${categoryColor(wonder.category)}66, #1D4257)`,
          }}
        />
      )}
      <div
        className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/35 to-ink/15"
        aria-hidden="true"
      />
      <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
        <span className="rounded-full bg-ink/75 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#EBF3F7] backdrop-blur-sm">
          {isToday ? "TODAY" : `DAY ${dayNumber}`}
        </span>
        <span className="rounded-full border border-white/25 bg-ink/55 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#EBF3F7] backdrop-blur-sm">
          {categoryLabel(wonder.category)}
        </span>
      </div>
      <div className="absolute inset-x-4 bottom-4 flex flex-col gap-1 text-[#EBF3F7]">
        <h3 className="font-condensed text-[24px] font-black uppercase leading-[0.92]">
          {wonder.title}
        </h3>
        <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-white/80">
          {wonder.place.country}
        </span>
      </div>
    </Link>
  );
}

/// A trail card as the app draws it: photo, a dark wash at the foot, the
/// category dot with DAY N, and the title.
function CompactTrailCard({ wonder, dayNumber, height }: { wonder: Wonder; dayNumber: number; height: number }) {
  const color = categoryColor(wonder.category);
  return (
    <Link
      href={`/wonder/daily?id=${encodeURIComponent(wonder.id)}`}
      onClick={() => saveReturnScroll("unearth")}
      onPointerDown={() => warmStoryColors(wonder.imageUrl)}
      className="relative block overflow-hidden rounded-[18px] active:scale-[0.99]"
      style={{ height, background: `linear-gradient(135deg, ${color}66, ${color})` }}
    >
      {wonder.imageUrl ? (
        <SmoothImage
          src={thumb(wonder.imageUrl, 256)}
          alt={wonder.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : null}
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(to bottom, transparent 45%, rgba(0,0,0,0.78))" }}
        aria-hidden="true"
      />
      <div className="absolute inset-x-3.5 bottom-3.5 flex flex-col gap-1.5">
        <span className="flex items-center gap-[7px] font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
          <span className="h-[7px] w-[7px] rounded-full" style={{ background: color }} aria-hidden="true" />
          DAY {dayNumber}
        </span>
        <h3 className="line-clamp-3 font-display text-[22px] font-black uppercase leading-[0.92] text-white">
          {wonder.title}
        </h3>
      </div>
    </Link>
  );
}

export default function UnearthPage() {
  return (
    <AuthGate>
      <UnearthContent />
    </AuthGate>
  );
}
