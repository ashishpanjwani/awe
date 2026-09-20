"use client";

import { use } from "react";
import Link from "next/link";
import { orderBy, where } from "firebase/firestore";
import { useBatch, useDrafts } from "@/lib/hooks";
import { Card, DraftRow } from "@/components/ui";

export default function BatchPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = use(params);
  const batch = useBatch(batchId);
  const { drafts, error } = useDrafts(
    [where("batchId", "==", batchId), orderBy("order", "asc")],
    [batchId]
  );

  const done = batch ? batch.completed + batch.failed : 0;
  const pct = batch && batch.total ? Math.round((done / batch.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-awe-teal underline">← Runway</Link>
        <h1 className="mt-2 font-serif text-3xl text-awe-slate">Batch</h1>
        <p className="font-mono text-xs text-stone-500">{batchId}</p>
      </div>

      {batch && (
        <Card>
          <div className="mb-2 flex items-baseline justify-between text-sm">
            <span className="text-stone-700">
              {done} of {batch.total} generated
              {batch.failed > 0 && <span className="text-red-600"> · {batch.failed} failed</span>}
            </span>
            <span className="font-mono text-xs text-stone-500">
              {batch.finishedAt ? "finished" : "running — drafts appear as they land"}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-stone-200">
            <div
              className="h-full rounded-full bg-awe-teal transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </Card>
      )}

      {error && <Card className="border-red-200 bg-red-50 text-sm text-red-700">{error}</Card>}

      {!drafts ? (
        <p className="text-stone-500">Loading…</p>
      ) : (
        <Card className="p-0">
          {drafts.map((d) => <DraftRow key={d.id} draft={d} />)}
        </Card>
      )}
    </div>
  );
}
