"use client";

import { useState } from "react";
import { CATEGORY_TINT, CATEGORY_INK, SCORE_THRESHOLD } from "@/lib/design";
import type { DraftStatus } from "@/lib/types";

export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`eyebrow ${className}`}>{children}</div>;
}

export function Chip({ label, tint, ink }: { label: string; tint?: string; ink?: string }) {
  return (
    <span
      className="rounded-2xl px-3 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em]"
      style={{ background: tint ?? "#fff", color: ink ?? "#211D18", border: tint ? "none" : "1px solid #E0D6C4" }}
    >
      {label}
    </span>
  );
}

export function CategoryChip({ category }: { category?: string }) {
  if (!category) return null;
  return <Chip label={category} tint={`${CATEGORY_TINT[category] ?? "#E0D6C4"}2e`} ink={CATEGORY_INK[category] ?? "#211D18"} />;
}

export function EmotionChip({ emotion }: { emotion?: string }) {
  if (!emotion) return null;
  return <Chip label={emotion.replace("_", " ")} tint="rgba(212,168,83,.22)" ink="#886821" />;
}

const STATUS_LABEL: Record<DraftStatus, string> = {
  queued: "Queued", generating: "Writing", review: "In review",
  approved: "Approved", rejected: "Set aside", published: "Published", failed: "Failed",
};
const STATUS_TONE: Record<DraftStatus, string> = {
  queued: "bg-pill text-pillink",
  generating: "bg-spark text-teal",
  review: "bg-pill text-pillink",
  approved: "bg-okbg text-ok",
  rejected: "bg-pill text-pillink",
  published: "bg-spark text-teal",
  failed: "bg-badbg text-bad",
};

export function StatusPill({ status }: { status: DraftStatus }) {
  return (
    <span className={`rounded-xl px-2.5 py-[3px] font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] ${STATUS_TONE[status]}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

/// Score and attempt count are rendered as large serif numerals rather than
/// badges: they are the two numbers a reviewer scans down a column, and at
/// this size the outliers announce themselves.
export function BigNumber({ value, label, alarm }: { value: React.ReactNode; label: string; alarm?: boolean }) {
  return (
    <div className="text-right">
      <div className={`font-serif text-2xl leading-none ${alarm ? "text-gold" : "text-ink"}`}>{value}</div>
      <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{label}</div>
    </div>
  );
}

export function Thumb({ url, size = 64 }: { url?: string; size?: number }) {
  const style = { width: size, height: size };
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" style={style} className="flex-none rounded-[10px] object-cover" />
  ) : (
    <div style={style} className="flex-none rounded-[10px] border border-dashed border-blankline bg-blank" />
  );
}

export function Button({
  children, onClick, variant = "primary", disabled, className = "", type = "button", title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "quiet" | "onDark";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
  title?: string;
}) {
  const tone = {
    primary: "border-none bg-slate text-white hover:bg-teal",
    secondary: "border border-line bg-white text-ink hover:border-teal hover:text-teal",
    quiet: "border border-line bg-cream text-ink hover:border-teal",
    onDark: "border-none bg-white text-slate hover:bg-cream",
  }[variant];
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full px-4 font-sans text-sm font-semibold transition disabled:cursor-default disabled:bg-[#D8CEBC] disabled:text-white disabled:hover:bg-[#D8CEBC] ${tone} ${className}`}
    >
      {children}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <i className={`fa-solid fa-circle-notch animate-spin ${className}`} />;
}

export function AttentionFlag({ reason }: { reason: string }) {
  return (
    <span className="flex items-center gap-1.5 font-sans text-[11px] font-semibold text-sand">
      <i className="fa-solid fa-triangle-exclamation text-[11px]" />
      {reason}
    </span>
  );
}

export function ScoreInk({ value }: { value: number | null }) {
  if (value === null) return <span className="font-mono text-xs text-muted">—</span>;
  return (
    <span className={`font-serif text-lg ${value <= SCORE_THRESHOLD ? "text-gold" : "text-ink"}`}>{value}</span>
  );
}

/// Copy-to-clipboard with the confirmation held long enough to read. Every
/// prompt in a film is destined for a paste into another tool, so this is the
/// most-pressed control in the app and silent success is not good enough.
export function CopyButton({ text, label = "Copy", className = "" }: {
  text: string; label?: string; className?: string;
}) {
  const [done, setDone] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1400);
    } catch {
      setDone(false);
    }
  };

  return (
    <button
      onClick={copy}
      disabled={!text}
      title={text ? "Copy to clipboard" : "Nothing to copy"}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition disabled:opacity-30 ${
        done ? "border-ok bg-okbg text-ok" : "border-line bg-white text-muted hover:border-teal hover:text-teal"
      } ${className}`}
    >
      <i className={`fa-solid ${done ? "fa-check" : "fa-copy"} text-[10px]`} />
      {done ? "Copied" : label}
    </button>
  );
}
