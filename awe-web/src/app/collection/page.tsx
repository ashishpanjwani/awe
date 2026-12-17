"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { ArchiveSkeleton } from "@/components/Skeletons";
import { SmoothImage } from "@/components/SmoothImage";
import { TopNav } from "@/components/TopNav";
import { LockIcon, Spinner } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { categoryColor, categoryLabel, categoryLabelColor } from "@/lib/categories";
import { thumb } from "@/lib/thumb";
import { warmStoryColors } from "@/lib/dominant-color";
import type { Wonder, WonderCollection } from "@/lib/types";
import { getCollection, getWondersForCollection } from "@/lib/wonders";

function CollectionDetailContent() {
  const { user, isPremium } = useAuth();
  const search = useSearchParams();
  const id = search.get("id")?.trim() ?? "";

  const [collection, setCollection] = useState<WonderCollection | null>(null);
  const [wonders, setWonders] = useState<Wonder[] | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!user) return;
    setCollection(null);
    setWonders(null);
    setMissing(false);
    if (!id) {
      setMissing(true);
      return;
    }
    let live = true;
    getCollection(id)
      .then(async (col) => {
        if (!live) return;
        if (!col) {
          setMissing(true);
          return;
        }
        setCollection(col);
        const ws = await getWondersForCollection(col);
        if (live) setWonders(ws);
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
    };
  }, [user, id]);

  // Locked for a free reader, except story 1, which anyone can read in
  // full. The others open as teasers rather than straight to the paywall.
  const locked = collection ? !collection.isFree && !isPremium : false;
  const firstWonder = wonders?.[0] ?? null;
  const readHref = (w: Wonder) =>
    `/wonder/read?id=${encodeURIComponent(w.id)}&collection=${encodeURIComponent(collection?.id ?? "")}`;
  const isFreeRead = (w: Wonder) => !locked || collection?.wonderIds[0] === w.id;

  return (
    <div className="min-h-dvh bg-parchment pb-24 text-ink md:pb-16">
      <TopNav active="unearth" />

      <main className="w-full">
        {missing ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
            <h1 className="font-condensed text-[42px] font-black uppercase text-ink">
              Collection not found
            </h1>
            <Link href="/unearth#collections" className="font-sans text-[15px] font-semibold text-deepcoral hover:underline">
              ← Back to Collections
            </Link>
          </div>
        ) : !collection ? (
          <div className="flex min-h-[60vh] items-center justify-center">
            <Spinner className="text-ink/70" size={26} />
          </div>
        ) : (
          <>
            {/* 1. EDITORIAL COLLECTION COVER BANNER (max-width 1280px) */}
            <section aria-label="Collection Cover" className="mx-auto flex max-w-[1280px] flex-col gap-6 px-5 pb-12 pt-8 md:px-10">
              <div>
                <Link
                  href="/unearth#collections"
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-deepcoral"
                >
                  ← ALL COLLECTIONS
                </Link>
              </div>

              <div className="relative flex min-h-[380px] animate-fadeUp items-end overflow-hidden rounded-3xl border border-rule bg-slate lg:min-h-[440px]">
                {collection.coverImageUrl ? (
                  <SmoothImage
                    src={thumb(collection.coverImageUrl, 640)}
                    alt={collection.title}
                    loading="eager"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(135deg, ${categoryColor(collection.category)}66, #1D4257)`,
                    }}
                  />
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/70 to-ink/30"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex max-w-2xl flex-col items-start gap-5 p-7 md:p-10 lg:p-12">
                  <span className="rounded-full border border-white/20 bg-ink/75 px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#EBF3F7] backdrop-blur-sm">
                    {collection.wonderIds.length} STORIES · {collection.isFree ? "FREE" : "PREMIUM"}
                  </span>

                  <h1 className="font-condensed text-[42px] font-black uppercase leading-[0.88] tracking-[-0.02em] text-[#EBF3F7] lg:text-[64px]">
                    {collection.title}
                  </h1>

                  <p className="font-serif text-[18px] leading-[1.6] text-white/90 md:text-[20px]">
                    {collection.description || collection.subtitle}
                  </p>

                  {firstWonder ? (
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                      <Link
                        href={readHref(firstWonder)}
                        className="inline-flex items-center justify-center rounded-full bg-coral px-8 py-3 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:bg-deepcoral hover:text-white"
                      >
                        {locked ? "Read story 1 free" : "Start reading · Story 1"}
                      </Link>
                      {locked ? (
                        <Link
                          href="/paywall"
                          className="font-sans text-[14.5px] font-semibold text-[#EBF3F7] underline-offset-4 hover:underline"
                        >
                          Unlock all {collection.wonderIds.length} with Premium →
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            {/* 2. NUMBERED ANTHOLOGY LIST (max-width 900px) */}
            <section aria-label="Collection Anthology" className="mx-auto max-w-[900px] px-5 pb-12 md:px-10">
              <div className="flex flex-col gap-2 border-t-2 border-ink pt-6">
                <div className="flex items-baseline justify-between pb-3">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    TABLE OF CONTENTS
                  </span>
                  <span className="font-mono text-[11px] font-medium uppercase tabular-nums tracking-[0.12em] text-muted">
                    {collection.wonderIds.length} CHAPTERS
                  </span>
                </div>

                {!wonders ? (
                  <ArchiveSkeleton />
                ) : (
                  <ol className="animate-fadeUp divide-y divide-rule">
                    {wonders.map((w, i) => {
                      const num = String(i + 1).padStart(2, "0");
                      const href = readHref(w);
                      const free = isFreeRead(w);
                      return (
                        <li key={w.id}>
                          <Link
                            href={href}
                            onPointerEnter={() => warmStoryColors(w.imageUrl)}
                            onPointerDown={() => warmStoryColors(w.imageUrl)}
                            className="group -mx-2 flex items-center gap-5 rounded px-2 py-6 transition-colors hover:bg-surface/50 md:gap-6"
                          >
                            <span className="min-w-10 shrink-0 font-condensed text-[32px] font-black uppercase tabular-nums leading-none text-ink/40 md:min-w-12 md:text-[36px]">
                              {num}
                            </span>

                            <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-xl border border-rule bg-surface md:h-[88px] md:w-[88px]">
                              {w.imageUrl ? (
                                <SmoothImage
                                  src={thumb(w.imageUrl, 256)}
                                  alt={w.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                                />
                              ) : null}
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <span
                                className="font-mono text-[11px] font-medium uppercase tracking-[0.12em]"
                                style={{ color: categoryLabelColor(w.category) }}
                              >
                                {categoryLabel(w.category)} · {w.place.country}
                              </span>
                              <h2 className="font-serif text-[20px] font-medium leading-[1.3] text-ink md:text-[22px]">
                                {w.title}
                              </h2>
                              <p className="line-clamp-2 font-dmserif text-[15px] italic text-muted">
                                {w.subtitle}
                              </p>
                            </div>

                            <span className="hidden shrink-0 items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted transition-colors group-hover:text-deepcoral sm:inline-flex">
                              {free ? (locked ? "Free · Read →" : "Read →") : <LockIcon size={16} />}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function CollectionPage() {
  return (
    <AuthGate>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-parchment text-ink/60">
            <Spinner size={26} />
          </div>
        }
      >
        <CollectionDetailContent />
      </Suspense>
    </AuthGate>
  );
}
