"use client";

import { useState } from "react";
import Link from "next/link";
import { orderBy, where } from "firebase/firestore";
import { api } from "@/lib/api";
import { useBatches, useDrafts, useRunway } from "@/lib/hooks";
import { Button, Card, DraftRow, Stat } from "@/components/ui";

const BATCH_SIZE = 14;

export default function RunwayPage() {
  const [tick, setTick] = useState(0);
  const { runway, error } = useRunway(tick);
  const batches = useBatches(5);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const { drafts: pending } = useDrafts(
    [where("status", "in", ["queued", "generating", "review", "approved", "failed"]), orderBy("order", "asc")],
    []
  );

  const start = async () => {
    setStarting(true);
    setMessage(null);
    try {
      const res = await api.startBatch(BATCH_SIZE);
      setMessage(`Queued ${res.count} wonders. They will appear below as each one finishes.`);
      setTick((t) => t + 1);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  };

  const runwayTone =
    !runway ? "" : runway.daysRemaining >= 7 ? "text-emerald-700"
    : runway.daysRemaining >= 3 ? "text-amber-700" : "text-red-700";

  return (
    <div className="space-y-8">
      <section>
        <h1 className="mb-1 font-serif text-3xl text-awe-slate">Runway</h1>
        <p className="mb-5 text-stone-600">
          How many days of reviewed wonders are still ahead of your readers.
        </p>

        {error && <Card className="mb-4 border-red-200 bg-red-50 text-sm text-red-700">{error}</Card>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Days covered"
            value={<span className={runwayTone}>{runway?.daysRemaining ?? "—"}</span>}
            hint={runway?.lastCoveredDate ? `through ${runway.lastCoveredDate}` : "nothing published yet"}
          />
          <Stat label="In review" value={runway?.draftsInReview ?? "—"} hint="waiting on you" />
          <Stat label="Approved" value={runway?.approvedDrafts ?? "—"} hint="ready to publish" />
          <Stat
            label="Failed"
            value={runway?.failedDrafts ?? "—"}
            hint={runway?.failedDrafts ? "retry from the draft page" : "none"}
          />
        </div>
      </section>

      <section>
        <Card className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-xl text-awe-slate">Generate the next {BATCH_SIZE} wonders</h2>
            <p className="mt-1 text-sm text-stone-600">
              Each one is generated, checked for duplicates, fact-checked against search, and scored
              by an editorial critic before it reaches you. They are produced one at a time so each
              can see the ones before it — expect this to take a while, and leave the page if you
              like. Nothing is published until you say so.
            </p>
            {runway && (
              <p className="mt-2 font-mono text-xs text-stone-500">
                Publishing would start at {runway.nextPublishDate}
              </p>
            )}
          </div>
          <Button onClick={start} disabled={starting} className="px-5 py-2.5">
            {starting ? "Queueing…" : `Generate ${BATCH_SIZE}`}
          </Button>
        </Card>
        {message && <p className="mt-2 text-sm text-stone-600">{message}</p>}
      </section>

      {batches && batches.length > 0 && (
        <section>
          <h2 className="mb-3 font-serif text-xl text-awe-slate">Recent batches</h2>
          <Card className="p-0">
            {batches.map((b) => {
              const done = b.completed + b.failed;
              return (
                <Link
                  key={b.id}
                  href={`/batch/${b.id}`}
                  className="flex items-center gap-4 border-b border-stone-100 px-4 py-3 last:border-0 hover:bg-stone-50"
                >
                  <span className="font-mono text-xs text-stone-400">{b.id.slice(0, 8)}</span>
                  <span className="flex-1 text-sm text-stone-700">
                    {done} of {b.total} done{b.failed ? `, ${b.failed} failed` : ""}
                  </span>
                  <span className="font-mono text-xs text-stone-500">
                    {b.finishedAt ? "finished" : "running…"}
                  </span>
                </Link>
              );
            })}
          </Card>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-serif text-xl text-awe-slate">Drafts</h2>
          <Link href="/publish" className="text-sm text-awe-teal underline">Go to publish →</Link>
        </div>
        {!pending ? (
          <p className="text-stone-500">Loading…</p>
        ) : pending.length === 0 ? (
          <Card className="text-stone-500">
            No drafts yet. Generate a batch above to get started.
          </Card>
        ) : (
          <Card className="p-0">
            {pending.map((d) => <DraftRow key={d.id} draft={d} />)}
          </Card>
        )}
      </section>
    </div>
  );
}
