"use client";

import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { orderBy, where } from "firebase/firestore";
import { api } from "@/lib/api";
import { useBatch, useDrafts } from "@/lib/hooks";
import { Page } from "@/components/Shell";
import { AttentionFlag, BigNumber, CategoryChip, Eyebrow, Spinner, StatusPill, Thumb } from "@/components/ui";
import { attempts, formatLongDay, needsAttention, placeLine, score, SCORE_THRESHOLD } from "@/lib/design";
import type { Draft } from "@/lib/types";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen"];
const spell = (n: number) => (n <= 14 ? WORDS[n] : String(n));

type FilterKey = "all" | "attention" | "approved" | "rejected" | "failed";

export default function BatchPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = use(params);
  const router = useRouter();
  const batch = useBatch(batchId);
  const { drafts, error } = useDrafts([where("batchId", "==", batchId), orderBy("order", "asc")], [batchId]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [stopping, setStopping] = useState(false);

  const all = drafts || [];
  const done = all.filter((d) => !["queued", "generating"].includes(d.status));
  const pending = all.filter((d) => d.status === "queued");
  const writing = all.find((d) => d.status === "generating");
  const inFlight = pending.length > 0 || !!writing;
  const flagged = done.filter((d) => needsAttention(d));

  const visible = useMemo(() => {
    switch (filter) {
      case "attention": return all.filter((d) => needsAttention(d));
      case "approved": return all.filter((d) => d.status === "approved");
      case "rejected": return all.filter((d) => d.status === "rejected");
      case "failed": return all.filter((d) => d.status === "failed");
      default: return all.filter((d) => d.status !== "queued");
    }
  }, [all, filter]);

  const stop = async () => {
    setStopping(true);
    try { await api.cancelBatch(batchId); }
    finally { setStopping(false); }
  };

  const filters: { key: FilterKey; label: string }[] = [
    { key: "all", label: `All ${all.length}` },
    { key: "attention", label: "Needs a look" },
    { key: "approved", label: "Approved" },
    { key: "rejected", label: "Set aside" },
    { key: "failed", label: "Failed" },
  ];

  return (
    <Page max="max-w-[1180px]">
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <div className="flex-1">
          <Eyebrow className="mb-2">
            Batch{batch?.startedAt ? ` · ${formatLongDay(new Date(batch.startedAt.seconds * 1000).toISOString().slice(0, 10))}` : ""}
          </Eyebrow>
          <h1 className="font-serif text-[30px] leading-[1.1] text-ink">
            {inFlight
              ? `${spell(done.length)} of ${spell(all.length).toLowerCase()} written`
              : flagged.length
                ? `${spell(all.length)} wonders, ${spell(flagged.length).toLowerCase()} need${flagged.length === 1 ? "s" : ""} a look`
                : `${spell(all.length)} wonders, all clear`}
          </h1>
        </div>

        {inFlight && (
          <div className="flex items-center gap-3 rounded-3xl border border-line bg-white px-4.5 py-3">
            <Spinner className="text-sm text-slate" />
            <span className="font-sans text-[13.5px] font-semibold text-ink">
              Writing {done.length + 1} of {all.length}
            </span>
            {pending.length > 0 && (
              <>
                <span className="h-4 w-px bg-line" />
                <button
                  onClick={stop}
                  disabled={stopping}
                  className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted hover:text-bad disabled:opacity-40"
                  title={`Drops the ${pending.length} not yet started`}
                >
                  {stopping ? "Stopping…" : "Stop"}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mb-4.5 flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-[19px] px-3.5 py-2 font-sans text-[13px] font-semibold transition ${
              filter === f.key ? "border border-slate bg-slate text-white" : "border border-line bg-white text-body hover:border-teal"
            }`}
          >
            {f.label}
          </button>
        ))}
        <div className="flex-1" />
        {flagged.length > 0 && (
          <div className="flex items-center gap-2 text-[13px] text-muted">
            <i className="fa-solid fa-triangle-exclamation text-xs text-gold" />
            {flagged.length} of {all.length} flagged for a closer read
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-3 text-[13.5px] text-badink">{error}</div>
      )}

      <div className="flex flex-col gap-2.5">
        {!drafts ? (
          <p className="text-muted">Loading…</p>
        ) : visible.length === 0 ? (
          <div className="card px-5 py-8 text-center text-[14.5px] text-muted">
            {inFlight ? "Nothing finished yet — the first one is being written." : "Nothing here."}
          </div>
        ) : (
          visible.map((d) => <QueueRow key={d.id} draft={d} onOpen={() => router.push(`/draft/${d.id}`)} />)
        )}

        {writing && (
          <div className="flex items-center gap-3.5 rounded-2xl border border-dashed border-blankline px-5 py-5">
            <Spinner className="text-[15px] text-muted" />
            <div className="flex-1">
              <div className="text-[15px] text-ink">Writing wonder {done.length + 1}</div>
              <div className="mt-0.5 text-[12.5px] text-muted">
                Generating, checking for duplicates, fact-checking, then scoring
              </div>
            </div>
            <span className="animate-pulse font-mono text-xs text-muted">IN PROGRESS</span>
          </div>
        )}

        {pending.length > 0 && (
          <div className="px-1 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            {pending.length} still queued
          </div>
        )}
      </div>
    </Page>
  );
}

function QueueRow({ draft, onOpen }: { draft: Draft; onOpen: () => void }) {
  const attn = needsAttention(draft);
  const s = score(draft);
  const n = attempts(draft);

  return (
    <div
      onClick={onOpen}
      className="flex cursor-pointer items-center gap-4 rounded-[13px] border bg-white px-4.5 py-3.5 transition hover:shadow-sm"
      style={{
        borderColor: attn ? "#E4CDA6" : "#E0D6C4",
        borderLeft: `3px solid ${attn ? "#A9761F" : "#E0D6C4"}`,
      }}
    >
      <Thumb url={draft.imageUrl} />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2.5">
          <StatusPill status={draft.status} />
          <CategoryChip category={draft.category} />
        </div>
        <div className="truncate font-serif text-lg leading-[1.18] text-ink">
          {draft.title || <span className="italic text-muted">untitled</span>}
        </div>
        {placeLine(draft) && (
          <div className="truncate font-mono text-[11px] text-muted">{placeLine(draft)}</div>
        )}
      </div>
      {draft.status === "failed" ? (
        <div className="flex flex-none items-center gap-3">
          <span className="hidden max-w-[320px] text-right text-[12.5px] leading-snug text-muted lg:block">
            {draft.error || "Generation did not complete"}
          </span>
          <AttentionFlag reason="Failed" />
        </div>
      ) : (
        <div className="flex flex-none items-center gap-5">
          <BigNumber value={s ?? "—"} label="Score" alarm={s !== null && s <= SCORE_THRESHOLD} />
          <div className="w-14">
            <BigNumber value={n || "—"} label="Tries" alarm={n >= 3} />
          </div>
          <div className="hidden w-28 lg:block">{attn && <AttentionFlag reason={attn} />}</div>
        </div>
      )}
    </div>
  );
}
