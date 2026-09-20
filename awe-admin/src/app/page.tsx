"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAppState } from "@/lib/app-state";
import { useDraftsByStatus } from "@/lib/hooks";
import { Page } from "@/components/Shell";
import { Button, Eyebrow, ScoreInk, Thumb } from "@/components/ui";
import { PublishModal } from "@/components/PublishModal";
import { addDays, formatDay, formatLongDay, placeLine, score } from "@/lib/design";

const BATCH_SIZE = 14;
const RUNWAY_TICKS = 21;

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
  "Eighteen", "Nineteen", "Twenty"];
const spell = (n: number) => (n <= 20 ? WORDS[n] : String(n));

export default function RunwayPage() {
  const router = useRouter();
  const { runway, runwayError, refreshRunway } = useAppState();
  const { drafts: approved } = useDraftsByStatus("approved");
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [starting, setStarting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Everything approved is selected until the editor says otherwise, since
  // publishing all of it is the overwhelmingly common intent.
  const chosen = useMemo(
    () => selected ?? new Set((approved || []).map((d) => d.id)),
    [selected, approved]
  );
  const queue = useMemo(() => (approved || []).filter((d) => chosen.has(d.id)), [approved, chosen]);

  const dates = useMemo(
    () => (runway ? queue.map((_, i) => addDays(runway.nextPublishDate, i)) : []),
    [runway, queue]
  );

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const start = async () => {
    setStarting(true); setNotice(null);
    try {
      const res = await api.startBatch(BATCH_SIZE);
      router.push(`/batch/${res.batchId}`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
      setStarting(false);
    }
  };

  const days = runway?.daysRemaining ?? 0;
  const lean = days <= 7;

  return (
    <Page>
      <Eyebrow className="mb-2">
        Today, {runway ? formatLongDay(runway.today) : "—"}
      </Eyebrow>
      <h1 className="mb-6 font-serif text-[32px] leading-[1.15] text-ink">
        {runway
          ? days === 0
            ? "Readers have nothing left"
            : `${spell(days)} day${days === 1 ? "" : "s"} of stories left`
          : "Loading…"}
      </h1>

      {runwayError && (
        <div className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-3 text-[13.5px] text-badink">
          {runwayError}
        </div>
      )}

      <div className="mb-3.5 flex flex-wrap items-stretch gap-3.5">
        <div className="card min-w-[330px] flex-1 p-[22px]">
          <div className="eyebrow-sm mb-2.5">Runway</div>
          <div className="flex items-baseline gap-2.5">
            <span className={`font-serif text-[46px] leading-none ${lean ? "text-gold" : "text-ink"}`}>
              {runway ? days : "—"}
            </span>
            <span className="text-[15px] text-muted">days of stories left</span>
          </div>
          <div className="mt-2.5 text-[13.5px] text-muted">
            {runway?.lastCoveredDate && days > 0 ? (
              <>Readers run dry on <b className="text-ink">{formatLongDay(runway.lastCoveredDate)}</b></>
            ) : (
              <>Nothing is scheduled ahead of today</>
            )}
          </div>
          {/* One tick per day of a three-week horizon: the shape of the gap
              is easier to feel than the number is to read. */}
          <div className="mt-4 flex gap-[3px]">
            {Array.from({ length: RUNWAY_TICKS }, (_, i) => (
              <div
                key={i}
                className={`h-[26px] flex-1 rounded-[3px] ${i < days ? (lean ? "bg-gold" : "bg-slate") : "bg-tick"}`}
              />
            ))}
          </div>
        </div>

        <div className="flex min-w-[250px] flex-1 flex-col rounded-2xl bg-slate p-[22px]">
          <div className="mb-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-white/60">
            Next batch
          </div>
          <div className="mb-1.5 font-serif text-xl leading-[1.32] text-white">
            Fourteen wonders
            {runway && <>, landing {formatDay(runway.nextPublishDate)} – {formatDay(addDays(runway.nextPublishDate, BATCH_SIZE - 1))}</>}
          </div>
          <div className="mb-auto pb-4 text-[13.5px] leading-[1.55] text-white/70">
            Written one at a time so each can avoid the last. Takes a while — safe to close this
            tab. Nothing publishes without you.
          </div>
          <Button variant="onDark" onClick={start} disabled={starting} className="h-[46px]">
            {starting ? "Queueing…" : `Generate ${BATCH_SIZE} wonders`}
          </Button>
        </div>
      </div>

      {notice && <p className="mb-4 text-[13.5px] text-bad">{notice}</p>}

      <div className="mb-8 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <Counter n={runway?.draftsInReview} label="awaiting review" href="/" />
        <Counter n={runway?.approvedDrafts} label="approved" href="/" />
        <Counter n={runway?.failedDrafts} label="failed" href="/failed" alarm />
        <Counter n={runway?.publishedCount} label="published" href="/" />
      </div>

      <h2 className="mb-1 font-serif text-[21px] text-ink">Ready to publish</h2>
      <p className="mb-4 text-sm text-muted">
        {!approved
          ? "Loading…"
          : approved.length === 0
            ? "Nothing approved yet. Approve drafts from the batch to line them up here."
            : runway
              ? `${spell(approved.length)} approved. They would run from ${formatDay(runway.nextPublishDate)}, straight after the last covered day.`
              : ""}
      </p>

      {approved && approved.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {approved.map((d) => {
            const i = queue.findIndex((q) => q.id === d.id);
            return (
              <div key={d.id} className="flex items-center gap-4 border-b border-rule3 px-4 py-3.5 last:border-0">
                <input
                  type="checkbox"
                  checked={chosen.has(d.id)}
                  onChange={() => toggle(d.id)}
                  className="h-[17px] w-[17px] flex-none cursor-pointer accent-slate"
                />
                <span className="w-[52px] flex-none font-mono text-[11.5px] font-semibold text-muted">
                  {i >= 0 && dates[i] ? formatDay(dates[i]) : "—"}
                </span>
                <Thumb url={d.imageUrl} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-serif text-base leading-tight text-ink">{d.title}</div>
                  <div className="truncate font-mono text-[11px] text-muted">{placeLine(d)}</div>
                </div>
                <ScoreInk value={score(d)} />
                <Link
                  href={`/draft/${d.id}`}
                  className="flex-none rounded-2xl border border-line bg-cream px-3.5 py-1.5 font-sans text-xs font-semibold text-ink hover:border-teal hover:text-teal"
                >
                  Open
                </Link>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-3.5 bg-cream px-4 py-4">
            <div className="flex-1 text-[13.5px] text-muted">
              {queue.length === 0
                ? "Nothing selected"
                : `${queue.length} selected · first lands ${formatDay(dates[0])}, last lands ${formatDay(dates[dates.length - 1])}`}
            </div>
            <Button
              onClick={() => setConfirming(true)}
              disabled={queue.length === 0}
              className="h-[42px]"
            >
              Publish {queue.length || ""}
            </Button>
          </div>
        </div>
      )}

      {confirming && runway && (
        <PublishModal
          drafts={queue}
          dates={dates}
          onClose={() => setConfirming(false)}
          onPublished={(first, count) => {
            setConfirming(false);
            setSelected(null);
            refreshRunway();
            setNotice(`Published ${count} wonder${count === 1 ? "" : "s"}, starting ${formatDay(first)}.`);
          }}
        />
      )}
    </Page>
  );
}

function Counter({ n, label, href, alarm }: { n?: number; label: string; href: string; alarm?: boolean }) {
  return (
    <Link href={href} className="card flex items-baseline gap-2.5 px-4 py-4 text-left hover:border-teal">
      <span className={`font-serif text-[27px] leading-none ${alarm && n ? "text-bad" : "text-ink"}`}>
        {n ?? "—"}
      </span>
      <span className="text-[13px] text-muted">{label}</span>
    </Link>
  );
}
