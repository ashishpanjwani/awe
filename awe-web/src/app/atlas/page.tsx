"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { SmoothImage } from "@/components/SmoothImage";
import { TopNav } from "@/components/TopNav";
import { CloseIcon, VolumeOffIcon, VolumeOnIcon } from "@/components/icons";
import { loadAtlas } from "@/lib/atlas";
import {
  isAmbienceEnabled,
  setAmbienceEnabled,
} from "@/lib/atlas-audio";
import { useAuth } from "@/lib/auth";
import { ATLAS_PIN_COLORS, CATEGORIES, categoryLabel, toCategory } from "@/lib/categories";
import { parseDayKey, shortDate } from "@/lib/days";
import { thumb } from "@/lib/thumb";
import { warmStoryColors } from "@/lib/dominant-color";
import { EMPTY_USER_STATE, type Wonder, type WonderUserState } from "@/lib/types";
import { getUserState, subscribeUserState } from "@/lib/user-state";

const GlobeView = dynamic(() => import("@/components/explorer/GlobeView"), { ssr: false });

function AtlasContent() {
  const { user } = useAuth();
  const [atlas, setAtlas] = useState<Wonder[] | null>(null);
  const [userState, setUserState] = useState<WonderUserState>(EMPTY_USER_STATE);
  const [scope, setScope] = useState<"kept" | "all">("kept");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<Wonder | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user) return;
    let live = true;
    loadAtlas()
      .then((a) => live && setAtlas(a))
      .catch(() => live && setFailed(true));
    getUserState().then((s) => live && setUserState(s));
    const unsub = subscribeUserState(setUserState);
    return () => {
      live = false;
      unsub();
    };
  }, [user]);

  const keptSet = useMemo(
    () => new Set([...userState.savedWonderIds, ...userState.engagedWonderIds]),
    [userState.savedWonderIds, userState.engagedWonderIds]
  );

  const keptWonders = useMemo(
    () => (atlas ?? []).filter((w) => keptSet.has(w.id)),
    [atlas, keptSet]
  );

  const visible = useMemo(() => {
    const base = scope === "kept" ? keptWonders : (atlas ?? []);
    if (!categoryFilter) return base;
    return base.filter((w) => w.category === categoryFilter);
  }, [scope, keptWonders, atlas, categoryFilter]);

  // Clear selection if switching scope/filter hides the selected wonder.
  useEffect(() => {
    if (selected && !visible.some((w) => w.id === selected.id)) {
      setSelected(null);
    }
  }, [visible, selected]);

  const countriesCount = useMemo(
    () => new Set((scope === "kept" ? keptWonders : (atlas ?? [])).map((w) => w.place.country)).size,
    [scope, keptWonders, atlas]
  );
  const wondersCount = scope === "kept" ? keptWonders.length : (atlas?.length ?? 0);

  const selectedDetails = selected ? userState.keptWonderDetails[selected.id] : undefined;
  const selectedDay = selected ? parseDayKey(selected.id) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-night text-parchment">
      <TopNav active="atlas" variant="dark" />

      <main className="starfield relative flex-1 overflow-hidden bg-night pb-16 md:pb-0">
        {/* 1. CENTERPIECE: Interactive 3D Globe (spins freely by default) */}
        {atlas ? (
          <div className="absolute inset-0 isolate">
            <GlobeView
              wonders={visible}
              selectedId={selected?.id ?? null}
              todayId={scope === "all" ? (atlas[0]?.id ?? null) : null}
              highlightId={null}
              flyTo={null}
              onSelect={(w) => setSelected(w)}
              onDeselect={() => setSelected(null)}
              onReady={() => setGlobeReady(true)}
            />
          </div>
        ) : null}

        {!globeReady && !failed ? (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 z-10 animate-pulse text-center font-mono text-[11px] uppercase tracking-[0.18em] text-white/50">
            SPINNING UP THE GLOBE…
          </p>
        ) : null}
        {failed ? (
          <p className="absolute inset-x-0 top-1/2 z-10 text-center font-sans text-[15px] text-white/75">
            Couldn&apos;t load your Atlas. Check your connection and reload.
          </p>
        ) : null}

        {/* 2A. TOP-LEFT EDITORIAL OVERLAY */}
        <div className="pointer-events-none absolute left-4 right-4 top-4 z-20 flex flex-col items-start justify-between gap-4 sm:flex-row md:left-10 md:right-10 md:top-8">
          <div className="pointer-events-auto flex max-w-md flex-col gap-3 rounded-2xl border border-white/15 bg-night-glass/75 p-4 backdrop-blur-md md:p-6">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ice-blue">
                YOUR ATLAS
              </span>
              <h1 className="font-condensed text-[30px] font-black uppercase leading-[0.88] text-parchment md:text-[36px]">
                WHERE YOU&apos;VE WANDERED
              </h1>
            </div>

            <div
              className="inline-flex w-fit self-start items-center rounded-full border border-white/15 bg-night/80 p-1"
              role="group"
              aria-label="Atlas story scope"
            >
              <button
                type="button"
                onClick={() => setScope("kept")}
                aria-pressed={scope === "kept"}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-sans text-[13px] font-semibold transition-colors ${
                  scope === "kept"
                    ? "bg-parchment text-ink"
                    : "text-white/75 hover:text-parchment"
                }`}
              >
                My Kept Stories ({keptWonders.length})
              </button>
              <button
                type="button"
                onClick={() => setScope("all")}
                aria-pressed={scope === "all"}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-sans text-[13px] font-semibold transition-colors ${
                  scope === "all"
                    ? "bg-parchment text-ink"
                    : "text-white/75 hover:text-parchment"
                }`}
              >
                All Published ({atlas?.length ?? 0})
              </button>
            </div>
          </div>

          {/* 2B. TOP-RIGHT STATS STACK */}
          <div className="pointer-events-auto hidden flex-col gap-2.5 sm:flex">
            <div className="flex min-w-[150px] flex-col items-end gap-0.5 rounded-2xl border border-white/15 bg-night-glass/75 px-5 py-3.5 backdrop-blur-md">
              <span className="font-condensed text-[34px] font-black uppercase tabular-nums leading-none text-parchment">
                {countriesCount}
              </span>
              <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ice-blue">
                COUNTRIES
              </span>
            </div>
            <div className="flex min-w-[150px] flex-col items-end gap-0.5 rounded-2xl border border-white/15 bg-night-glass/75 px-5 py-3.5 backdrop-blur-md">
              <span className="font-condensed text-[34px] font-black uppercase tabular-nums leading-none text-parchment">
                {wondersCount}
              </span>
              <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ice-blue">
                WONDERS
              </span>
            </div>
          </div>
        </div>

        {/* 2C. BOTTOM BAR: Legend + Ambience + Hint / Selected Card */}
        <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex flex-col-reverse items-start justify-between gap-4 lg:flex-row lg:items-end md:bottom-8 md:left-10 md:right-10">
          {/* Bottom-left: Category Legend + Audio Toggle */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-3 rounded-full border border-white/15 bg-night-glass/75 px-4 py-2.5 backdrop-blur-md">
              {CATEGORIES.map((c) => {
                const active = categoryFilter === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoryFilter(active ? null : c)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] transition-opacity ${
                      categoryFilter && !active ? "opacity-45 hover:opacity-80" : "text-white/90"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: ATLAS_PIN_COLORS[toCategory(c)] }}
                      aria-hidden="true"
                    />
                    <span>{categoryLabel(c)}</span>
                  </button>
                );
              })}
            </div>
            <AmbienceToggle />
          </div>

          {/* Bottom-right: Selected Wonder Preview Card, or calm mobile-style hint */}
          {selected ? (
            <article
              key={selected.id}
              aria-label="Selected Wonder Preview"
              className="pointer-events-auto relative flex w-full max-w-[396px] animate-sheetUp items-start gap-4 rounded-[20px] border border-rule bg-parchment p-4 text-ink shadow-2xl"
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-rule bg-surface">
                {selected.imageUrl ? (
                  <SmoothImage
                    src={thumb(selected.imageUrl, 256)}
                    alt={selected.title}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-1 pr-6">
                <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted">
                  {categoryLabel(selected.category).toUpperCase()} · {selected.place.country.toUpperCase()}
                </span>
                <h2 className="line-clamp-2 font-serif text-[18px] font-semibold leading-snug text-ink">
                  {selected.title}
                </h2>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {selectedDetails?.feeling ? (
                    <span className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink">
                      Felt: {selectedDetails.feeling}
                    </span>
                  ) : keptSet.has(selected.id) ? (
                    <span className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink">
                      Kept
                    </span>
                  ) : selectedDay ? (
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                      {shortDate(selectedDay)}
                    </span>
                  ) : (
                    <span />
                  )}
                  <Link
                    href={`/wonder/daily?id=${encodeURIComponent(selected.id)}&from=atlas`}
                    onPointerEnter={() => warmStoryColors(selected.imageUrl)}
                    onPointerDown={() => warmStoryColors(selected.imageUrl)}
                    className="font-sans text-[13.5px] font-semibold text-deepcoral hover:underline"
                  >
                    Read this wonder →
                  </Link>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close preview"
                className="absolute right-2.5 top-2.5 rounded-full p-1 text-muted hover:bg-black/5 hover:text-ink"
              >
                <CloseIcon size={16} />
              </button>
            </article>
          ) : globeReady ? (
            <p className="pointer-events-none font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/45">
              {visible.length === 0
                ? "KEEP A WONDER TO PIN IT TO YOUR ATLAS"
                : "DRAG TO SPIN · TAP A PIN"}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}

function AmbienceToggle() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(isAmbienceEnabled());
  }, []);

  const toggle = () => {
    const next = !on;
    setOn(next);
    setAmbienceEnabled(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-night-glass/75 px-4 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-parchment backdrop-blur-md transition-colors hover:border-halo-blue"
    >
      {on ? <VolumeOnIcon size={16} /> : <VolumeOffIcon size={16} />}
      <span>Sound</span>
    </button>
  );
}

export default function AtlasPage() {
  return (
    <AuthGate dark>
      <AtlasContent />
    </AuthGate>
  );
}
