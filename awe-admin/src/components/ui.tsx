"use client";

import Link from "next/link";
import type { Draft, DraftStatus } from "@/lib/types";

export function Button({
  children, onClick, variant = "primary", disabled, className = "", type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const styles = {
    primary: "bg-awe-slate text-white hover:bg-awe-teal",
    secondary: "border border-stone-300 bg-white text-stone-700 hover:border-awe-teal hover:text-awe-teal",
    danger: "border border-red-300 bg-white text-red-700 hover:bg-red-50",
    ghost: "text-stone-600 hover:text-awe-teal",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded px-3 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

const STATUS_STYLES: Record<DraftStatus, string> = {
  queued: "bg-stone-100 text-stone-600",
  generating: "bg-blue-100 text-blue-700",
  review: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-stone-200 text-stone-500 line-through",
  published: "bg-awe-slate/10 text-awe-slate",
  failed: "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: DraftStatus }) {
  return (
    <span className={`rounded px-2 py-0.5 font-mono text-xs ${STATUS_STYLES[status] ?? "bg-stone-100"}`}>
      {status}
    </span>
  );
}

/// Scores are the reviewer's triage signal: anything under the threshold the
/// generator itself would have rejected is called out, not just coloured.
export function ScoreBadge({ score }: { score?: number }) {
  if (score === undefined || score === null || score === 0) {
    return <span className="font-mono text-xs text-stone-400">no score</span>;
  }
  const tone =
    score >= 8 ? "bg-emerald-100 text-emerald-800"
    : score >= 7 ? "bg-lime-100 text-lime-800"
    : score >= 5 ? "bg-amber-100 text-amber-800"
    : "bg-red-100 text-red-700";
  return (
    <span className={`rounded px-2 py-0.5 font-mono text-xs ${tone}`} title="Editorial critique score">
      {score}/10
    </span>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-stone-200 bg-white p-4 ${className}`}>{children}</div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card>
      <div className="font-mono text-xs uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-1 font-serif text-3xl text-awe-slate">{value}</div>
      {hint && <div className="mt-1 text-xs text-stone-500">{hint}</div>}
    </Card>
  );
}

export function DraftRow({ draft, selectable, selected, onSelect }: {
  draft: Draft;
  selectable?: boolean;
  selected?: boolean;
  onSelect?: (id: string) => void;
}) {
  const score = draft.generationLog?.finalScore;
  const below = draft.generationLog?.belowThreshold;
  const attempts = draft.generationLog?.attempts?.length;

  return (
    <div className="flex items-center gap-3 border-b border-stone-100 px-4 py-3 last:border-0 hover:bg-stone-50">
      {selectable && (
        <input
          type="checkbox"
          checked={!!selected}
          onChange={() => onSelect?.(draft.id)}
          className="h-4 w-4 accent-awe-slate"
        />
      )}
      <div className="min-w-0 flex-1">
        <Link href={`/draft/${draft.id}`} className="block truncate font-medium text-stone-900 hover:text-awe-teal">
          {draft.title || <span className="italic text-stone-400">untitled</span>}
        </Link>
        <div className="truncate text-sm text-stone-500">
          {draft.subtitle || (draft.error ? <span className="text-red-600">{draft.error}</span> : "—")}
        </div>
      </div>
      <div className="hidden w-32 shrink-0 truncate font-mono text-xs text-stone-500 sm:block">
        {draft.place?.country || ""}
      </div>
      <div className="hidden w-20 shrink-0 font-mono text-xs text-stone-500 md:block">
        {draft.category || ""}
      </div>
      {attempts !== undefined && attempts > 2 && (
        <span className="hidden shrink-0 font-mono text-xs text-amber-700 lg:block" title="Attempts needed">
          {attempts} tries
        </span>
      )}
      {below && (
        <span className="shrink-0 font-mono text-xs text-red-600" title="Scored below the quality threshold">
          below bar
        </span>
      )}
      <ScoreBadge score={score} />
      <StatusBadge status={draft.status} />
    </div>
  );
}
