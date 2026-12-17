"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { preloadAtlasAmbience, startAtlasAmbience } from "@/lib/atlas-audio";
import { useAuth } from "@/lib/auth";
import { FEELINGS, categoryColor, categoryLabel } from "@/lib/categories";
import { longDate, publishedOn, shortDate, parseDayKey } from "@/lib/days";
import { pageTintFor, storyColorsFor, warmStoryColors } from "@/lib/dominant-color";
import { claimDevelop } from "@/lib/local";
import { storyParagraphs } from "@/lib/parse";
import { FALLBACK_STORY_COLORS, FALLBACK_TINT, type PageTint, type StoryColors } from "@/lib/story-colors";
import { rawUrlFromThumb, thumb } from "@/lib/thumb";
import { EMPTY_USER_STATE, type Wonder, type WonderSource, type WonderUserState } from "@/lib/types";
import { getKeepCount, getUserState, isKept, keepWonder, subscribeUserState, unkeepWonder } from "@/lib/user-state";
import { getRelatedWonders } from "@/lib/wonders";
import { LockIcon, Spinner } from "./icons";
import { StorySkeleton } from "./Skeletons";
import { SmoothImage } from "./SmoothImage";
import { useToast } from "./toast";

const TINT_WAIT_MS = 1500;
const TEASER_PARAGRAPHS = 1;
/// The last paragraph of a teaser dissolves into the page.
const TEASER_FADE: React.CSSProperties = {
  maskImage: "linear-gradient(to bottom, #000 25%, transparent)",
  WebkitMaskImage: "linear-gradient(to bottom, #000 25%, transparent)",
};

/// The story's photograph. A blurred copy of the small thumbnail (usually
/// already cached from the list the reader came from) fills the frame at
/// once; the large copy fades, or develops, in over it once it has loaded.
function HeroPhoto({ url, alt, develop }: { url: string; alt: string; develop: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [src, setSrc] = useState(() => thumb(url, 1280));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) setReady(true);
  }, [src]);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={thumb(url, 256)}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        decoding="async"
        onLoad={() => setReady(true)}
        onError={() => {
          const raw = rawUrlFromThumb(src);
          if (raw && raw !== src) setSrc(raw);
        }}
        className={`relative h-full w-full object-cover ${
          !ready ? "opacity-0" : develop ? "develop" : "opacity-100 transition-opacity duration-500 ease-out"
        }`}
      />
    </>
  );
}

function coordinates(lat: number, lon: number) {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
}

export function StoryReader({
  wonder,
  source,
  back,
  isToday = false,
  teaser = false,
}: {
  wonder: Wonder;
  source: WonderSource;
  back?: { label: string; href: string };
  isToday?: boolean;
  /// A Premium story shown to a free reader: the photo, the headline and
  /// the opening, fading into the way to read the rest.
  teaser?: boolean;
}) {
  // Like the app, the story appears already in its photo's colour: the page
  // holds its skeleton until the colour is read, so nothing changes colour
  // on screen. A photo slower than TINT_WAIT_MS gets the fallback instead.
  const [tint, setTint] = useState<PageTint | null>(null);
  const [develop, setDevelop] = useState(false);
  const [related, setRelated] = useState<Wonder[]>([]);

  useEffect(() => {
    let live = true;
    setTint(null);
    setDevelop(claimDevelop(wonder.id));
    track(teaser ? "teaser_viewed" : "wonder_opened", { wonder_id: wonder.id, source });
    window.scrollTo({ top: 0 });
    const timer = window.setTimeout(() => live && setTint((t) => t ?? FALLBACK_TINT), TINT_WAIT_MS);
    pageTintFor(wonder.imageUrl).then((t) => {
      if (!live) return;
      window.clearTimeout(timer);
      setTint(t);
    });
    if (source === "daily") {
      getRelatedWonders(wonder).then((rs) => live && setRelated(rs.slice(0, 3)));
    } else {
      setRelated([]);
    }
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [wonder, source, teaser]);

  if (!tint) return <StorySkeleton />;

  const c = tint.story;
  const allParagraphs = storyParagraphs(wonder.story);
  const paragraphs = teaser ? allParagraphs.slice(0, TEASER_PARAGRAPHS) : allParagraphs;
  const day = parseDayKey(wonder.id);
  const dateLabel =
    source === "daily"
      ? longDate(publishedOn(wonder)).toUpperCase()
      : categoryLabel(wonder.category).toUpperCase();

  return (
    <div
      className="min-h-[calc(100dvh-65px)] pb-24 transition-colors duration-500 md:pb-16"
      style={{ background: tint.background }}
    >
      {/* Optional breadcrumb back when opened from Unearth / Collection / Atlas */}
      {back ? (
        <div className="mx-auto max-w-[1280px] px-5 pb-4 pt-5 md:px-10 md:pb-0 md:pt-6">
          <Link
            href={back.href}
            onPointerEnter={() => {
              if (back.href === "/atlas") preloadAtlasAmbience();
            }}
            onClick={() => {
              if (back.href === "/atlas") void startAtlasAmbience().catch(() => {});
            }}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-deepcoral"
          >
            ← {back.label}
          </Link>
        </div>
      ) : null}

      {/* 1. HERO SPREAD (2-column asymmetric split, max-width 1280px) */}
      <section aria-label="Story Hero" className="mx-auto max-w-[1280px] pb-8 md:px-10 md:pb-12 md:pt-8">
        {/* Phones: full bleed, as in the app. From md up: the framed spread. */}
        <div className="grid grid-cols-1 overflow-hidden md:rounded md:border md:border-rule lg:grid-cols-[58fr_42fr]">
          {/* Left (58%): Full-bleed photograph */}
          <div className="relative h-[64svh] min-h-[340px] overflow-hidden bg-surface md:h-auto md:min-h-[420px] lg:min-h-[540px]">
            {wonder.imageUrl ? (
              <HeroPhoto key={wonder.id} url={wonder.imageUrl} alt={wonder.title} develop={develop} />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background: `linear-gradient(135deg, ${categoryColor(wonder.category)}66, #1D4257)`,
                }}
              />
            )}
            <span className="absolute bottom-5 left-5 inline-flex items-center rounded-full bg-ink/80 px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#EBF3F7] backdrop-blur-sm">
              {isToday ? "TODAY · " : day && source === "daily" ? `${shortDate(day).toUpperCase()} · ` : ""}
              {categoryLabel(wonder.category).toUpperCase()}
            </span>
          </div>

          {/* Right (42%): Solid color-blocked masthead */}
          <div
            className={`flex flex-col justify-between gap-10 p-7 transition-colors duration-500 md:p-10 lg:p-12 ${
              develop ? "masthead-in" : ""
            }`}
            style={{ background: c.block, color: "#FFFFFF" }}
          >
            <div className="flex flex-col gap-5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-white/95">
                {dateLabel}
              </span>
              <h1
                className={`font-condensed text-[42px] font-black uppercase leading-[0.88] tracking-[-0.02em] sm:text-[54px] lg:text-[64px] ${
                  develop ? "title-rise" : ""
                }`}
                style={{ color: c.cream }}
              >
                {wonder.title}
              </h1>
              <p className="font-dmserif text-[19px] italic leading-[1.45] text-white/95 md:text-[20px]">
                {wonder.subtitle}
              </p>
            </div>

            <div className="flex flex-col gap-4 pt-4">
              <div className="h-[2px] w-10" style={{ background: c.cream }} aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-white">
                  {wonder.place.name} · {wonder.place.region ? `${wonder.place.region}, ` : ""}
                  {wonder.place.country}
                </span>
                <span className="font-mono text-[11px] font-medium uppercase tabular-nums tracking-[0.1em] text-white/80">
                  {coordinates(wonder.place.lat, wonder.place.lon)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. READING BODY & SIDEBAR (2-column magazine spread, max-width 1160px) */}
      <section
        aria-label="Story Reading Canvas"
        className={`mx-auto max-w-[1160px] px-7 pb-14 md:px-10 md:pb-16 ${develop ? "prose-in" : "animate-fadeUp"}`}
      >
        <div className="grid grid-cols-1 items-start justify-between gap-10 lg:grid-cols-[minmax(0,65ch)_320px] lg:gap-12">
          {/* Main Left Column: Longform Story Prose + Reflection Card */}
          <div className="flex flex-col gap-12">
            <article className="flex max-w-prose flex-col gap-6">
              {paragraphs.map((p, i) => (
                <p
                  key={i}
                  className="font-serif text-[18.5px] leading-[1.75] text-body md:text-[19px]"
                  style={teaser && i === paragraphs.length - 1 ? TEASER_FADE : undefined}
                >
                  {p}
                </p>
              ))}
            </article>

            {teaser ? (
              <TeaserGate wonder={wonder} blockColor={c.block} source={source} />
            ) : (
              <KeepCard wonder={wonder} blockColor={c.block} source={source} />
            )}
          </div>

          {/* Right Margin Column (320px sticky editorial sidebar) */}
          <aside aria-label="Editorial margin notes" className="flex flex-col gap-4 lg:sticky lg:top-8">
            {wonder.curiositySpark && !teaser ? (
              <article
                className="flex flex-col gap-2.5 rounded-2xl p-6 transition-colors duration-500"
                style={{ background: c.soft, color: c.deep }}
              >
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em]">
                  ✦ DID YOU KNOW
                </span>
                <p className="font-sans text-[15.5px] leading-[1.6]">{wonder.curiositySpark}</p>
              </article>
            ) : null}

            {wonder.imageAttribution ? (
              <p className="px-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted">
                PHOTOGRAPH · {wonder.imageAttribution}
              </p>
            ) : null}
          </aside>
        </div>
      </section>

      {/* 3. RELATED WONDERS SHELF (separated by a 2px #211D18 rule) */}
      {related.length > 0 ? (
        <section aria-label="Meanwhile, Elsewhere" className="mx-auto max-w-[1280px] px-5 pb-6 md:px-10">
          <div className="flex flex-col gap-6 border-t-2 border-ink pt-8">
            <h2 className="font-condensed text-[30px] font-black uppercase leading-[0.88] tracking-[-0.01em] text-ink md:text-[36px]">
              MEANWHILE, ELSEWHERE
            </h2>
            {/* Phones: the app's sideways row of small cards */}
            <div className="no-scrollbar -mx-5 flex gap-3.5 overflow-x-auto px-5 md:hidden">
              {related.map((w) => (
                <RelatedWonderCard key={w.id} wonder={w} compact />
              ))}
            </div>
            <div className="hidden grid-cols-3 items-stretch gap-6 md:grid">
              {related.map((w) => (
                <RelatedWonderCard key={w.id} wonder={w} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function RelatedWonderCard({ wonder, compact = false }: { wonder: Wonder; compact?: boolean }) {
  const [colors, setColors] = useState<StoryColors>(FALLBACK_STORY_COLORS);

  useEffect(() => {
    let live = true;
    storyColorsFor(wonder.imageUrl).then((c) => live && setColors(c));
    return () => {
      live = false;
    };
  }, [wonder.imageUrl]);

  if (compact) {
    // As the app draws it (related_wonders.dart): 200px wide, the photo,
    // then the colour block with CATEGORY · COUNTRY and the title.
    return (
      <Link
        href={`/wonder/daily?id=${encodeURIComponent(wonder.id)}`}
        onPointerDown={() => warmStoryColors(wonder.imageUrl)}
        className="flex h-[246px] w-[200px] shrink-0 flex-col overflow-hidden rounded-[14px] active:scale-[0.99]"
      >
        <div className="h-[150px] shrink-0 overflow-hidden bg-surface">
          {wonder.imageUrl ? (
            <SmoothImage src={thumb(wonder.imageUrl, 256)} alt={wonder.title} loading="lazy" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-[7px] px-[13px] pb-3.5 pt-3 transition-colors duration-500" style={{ background: colors.block }}>
          <span className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-white">
            {categoryLabel(wonder.category)} · {wonder.place.country}
          </span>
          <h3 className="line-clamp-2 font-display text-[23px] font-black uppercase leading-[0.95]" style={{ color: colors.cream }}>
            {wonder.title}
          </h3>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/wonder/daily?id=${encodeURIComponent(wonder.id)}`}
      className="group flex h-full flex-col overflow-hidden rounded border border-rule transition-transform duration-200 ease-out hover:-translate-y-0.5"
    >
      <div className="aspect-[16/10] overflow-hidden bg-surface">
        {wonder.imageUrl ? (
          <SmoothImage
            src={thumb(wonder.imageUrl, 640)}
            alt={wonder.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : null}
      </div>
      <div
        className="flex flex-1 flex-col justify-between gap-4 p-6 transition-colors duration-500"
        style={{ background: colors.block }}
      >
        <h3
          className="font-condensed text-[26px] font-black uppercase leading-[0.92]"
          style={{ color: colors.cream }}
        >
          {wonder.title}
        </h3>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-white/90">
            {wonder.place.country}
          </span>
          <span className="rounded-full border border-white/30 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-white">
            {categoryLabel(wonder.category)}
          </span>
        </div>
      </div>
    </Link>
  );
}

/// Where a teaser stops: the rest of the story is a Premium read.
function TeaserGate({ wonder, blockColor, source }: { wonder: Wonder; blockColor: string; source: WonderSource }) {
  return (
    <div
      className="-mt-6 flex flex-col items-start gap-5 rounded-2xl p-7 text-white md:p-8"
      style={{ background: blockColor }}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
        <LockIcon size={18} />
      </span>
      <div className="flex flex-col gap-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-white/80">
          PREMIUM STORY
        </span>
        <p className="font-condensed text-[30px] font-black uppercase leading-[0.92] md:text-[34px]">
          The rest of this story is waiting
        </p>
        <p className="font-sans text-[15px] leading-[1.55] text-white/85">
          Read every story ever told on Awe, and all the collections, with Premium.
        </p>
      </div>
      <Link
        href="/paywall"
        onClick={() => track("teaser_unlock_click", { wonder_id: wonder.id, source })}
        className="inline-flex items-center justify-center rounded-full bg-white px-7 py-3 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:bg-parchment"
      >
        Keep reading with Premium
      </Link>
    </div>
  );
}

function KeepCard({
  wonder,
  blockColor,
  source,
}: {
  wonder: Wonder;
  blockColor: string;
  source: WonderSource;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [state, setState] = useState<WonderUserState>(EMPTY_USER_STATE);
  const [count, setCount] = useState(0);
  const [feeling, setFeeling] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    getUserState().then(setState);
    return subscribeUserState(setState);
  }, [user]);

  useEffect(() => {
    getKeepCount(wonder.id).then(setCount);
  }, [wonder.id]);

  const kept = isKept(state, wonder.id);
  const details = state.keptWonderDetails[wonder.id];

  useEffect(() => {
    setFeeling(details?.feeling ?? null);
    setNote(details?.note ?? "");
    setEditing(false);
  }, [wonder.id, details?.feeling, details?.note]);

  const save = async () => {
    setBusy(true);
    try {
      const wasKept = isKept(await getUserState(), wonder.id);
      await keepWonder(wonder, feeling, note.trim() || null);
      if (!wasKept) setCount((n) => n + 1);
      setEditing(false);
      toast(wasKept ? "Saved" : "Kept. It's on your Atlas now.");
    } catch {
      toast("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await unkeepWonder(wonder.id);
      setCount((n) => Math.max(0, n - 1));
      toast("Removed from kept");
    } finally {
      setBusy(false);
    }
  };

  const others = kept ? count - 1 : count;
  const countLine =
    count <= 0
      ? null
      : kept
        ? others <= 0
          ? "You’ve kept this"
          : `You and ${others} ${others === 1 ? "other" : "others"} have kept this`
        : `${count} ${count === 1 ? "person has" : "people have"} kept this`;

  if (kept && !editing) {
    return (
      <article className="flex animate-fadeUp flex-col gap-4 rounded-2xl border border-rule bg-white p-6 md:p-8">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-sans text-[15px] font-semibold text-[#5B4718]">
            <span className="h-2.5 w-2.5 animate-bounce1 rounded-full bg-sacred" /> Kept in your collection
          </p>
          <span className="flex gap-4 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            <button type="button" onClick={() => setEditing(true)} className="hover:text-ink">
              Edit
            </button>
            <button type="button" onClick={remove} disabled={busy} className="hover:text-deepcoral">
              Remove
            </button>
          </span>
        </div>
        {details?.feeling ? (
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            Felt: {details.feeling}
          </p>
        ) : null}
        {details?.note ? (
          <p className="font-dmserif text-[20px] italic leading-normal text-ink">“{details.note}”</p>
        ) : null}
        <footer className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <ShareButton wonder={wonder} source={source} />
          {countLine ? (
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
              {countLine}
            </span>
          ) : null}
        </footer>
      </article>
    );
  }

  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-rule bg-white p-6 md:p-8">
      <header className="flex flex-col gap-1">
        <h2 className="font-condensed text-[26px] font-black uppercase leading-[0.92] text-ink">
          KEEP THIS ONE
        </h2>
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
          HOW DID IT LEAVE YOU FEELING?
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="How did this story leave you feeling?">
        {FEELINGS.map((f) => {
          const on = feeling === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFeeling(on ? null : f)}
              aria-pressed={on}
              className="rounded-full border px-4 py-1.5 font-sans text-[14px] font-semibold transition-all duration-150 active:scale-[0.96]"
              style={{
                background: on ? blockColor : "#F6F1E9",
                borderColor: on ? blockColor : "#E6DCCB",
                color: on ? "#FFFFFF" : "#211D18",
              }}
            >
              {f}
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor={`note-${wonder.id}`} className="sr-only">
          Anything you want to remember?
        </label>
        <textarea
          id={`note-${wonder.id}`}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything you want to remember?"
          className="w-full resize-none rounded border border-rule bg-parchment px-4 py-2.5 font-serif text-[16px] text-ink outline-none placeholder:text-muted focus:border-slate"
        />
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-coral px-6 py-2.5 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:bg-deepcoral hover:text-white disabled:opacity-70"
          >
            {busy ? <Spinner size={15} /> : null}
            <span>{kept ? "Save" : "Keep it"}</span>
          </button>
          <ShareButton wonder={wonder} source={source} />
          {kept ? (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3 py-2 font-sans text-[14px] text-muted hover:text-ink"
            >
              Cancel
            </button>
          ) : null}
        </div>

        {countLine ? (
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            {countLine}
          </span>
        ) : null}
      </footer>
    </article>
  );
}

/// The story's photo as a file the share sheet accepts, or null. Fetched
/// ahead of the tap: Safari drops a share that waits on a download after the
/// tap. The hero already loaded this URL, so it normally comes from cache.
function useSharePhoto(wonder: Wonder): React.RefObject<File | null> {
  const photo = useRef<File | null>(null);
  useEffect(() => {
    photo.current = null;
    if (!wonder.imageUrl || !navigator.canShare || !matchMedia("(pointer: coarse)").matches) return;
    let live = true;
    fetch(thumb(wonder.imageUrl, 1280))
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!live || !blob || !blob.type.startsWith("image/")) return;
        const ext = blob.type.split("/")[1].replace("jpeg", "jpg");
        const file = new File([blob], `awe-${wonder.id}.${ext}`, { type: blob.type });
        if (navigator.canShare({ files: [file] })) photo.current = file;
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [wonder.id, wonder.imageUrl]);
  return photo;
}

function ShareButton({ wonder, source }: { wonder: Wonder; source: WonderSource }) {
  const toast = useToast();
  const photo = useSharePhoto(wonder);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}/wonder/${source === "daily" ? "daily" : "read"}/${wonder.id}`;
        track("share", { content_type: "wonder", item_id: wonder.id, method: "web" });
        if (navigator.share && matchMedia("(pointer: coarse)").matches) {
          try {
            // With a photo, the link goes in the text: some apps drop the
            // url field when a file comes along.
            await navigator.share(
              photo.current
                ? { files: [photo.current], title: wonder.title, text: `${wonder.title}: ${wonder.subtitle}\n${url}` }
                : { title: wonder.title, text: `${wonder.title}: ${wonder.subtitle}`, url }
            );
            return;
          } catch (e) {
            if ((e as Error).name === "AbortError") return;
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          toast("Link copied");
        } catch {
          toast("Couldn't copy the link");
        }
      }}
      className="inline-flex items-center justify-center rounded-full border border-rule bg-white px-6 py-2.5 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:border-ink hover:bg-surface"
    >
      Share
    </button>
  );
}
