"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useDraftsByStatus, useRunway } from "@/lib/hooks";
import { Button, Card, DraftRow } from "@/components/ui";

/// Mirrors the server's date assignment so the reviewer sees exactly which
/// day each wonder lands on before committing. The server recomputes it and
/// skips any date that filled up meanwhile, so this is a preview, not the
/// decision.
function addDays(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export default function PublishPage() {
  const [tick, setTick] = useState(0);
  const { runway } = useRunway(tick);
  const { drafts: approved } = useDraftsByStatus("approved");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ draftId: string; errors: string[] }[] | null>(null);

  const ordered = useMemo(
    () => (approved || []).filter((d) => selected.has(d.id)),
    [approved, selected]
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const selectAll = () => setSelected(new Set((approved || []).map((d) => d.id)));
  const clear = () => setSelected(new Set());

  const publish = async () => {
    setBusy(true); setResult(null); setProblems(null);
    try {
      const res = await api.publish(ordered.map((d) => d.id));
      setResult(`Published ${res.published.length} wonders, ${res.firstDate} through ${res.lastDate}.`);
      clear();
      setTick((t) => t + 1);
    } catch (e) {
      if (e instanceof ApiError && e.problems) { setProblems(e.problems); setResult(e.message); }
      else setResult(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-awe-teal underline">← Runway</Link>
        <h1 className="mt-2 font-serif text-3xl text-awe-slate">Publish</h1>
        <p className="text-stone-600">
          Approved wonders land on consecutive days starting the day after the runway ends.
        </p>
      </div>

      {runway && (
        <Card className="flex flex-wrap gap-6 text-sm">
          <div>
            <div className="font-mono text-xs uppercase text-stone-500">Runway ends</div>
            <div className="text-lg text-awe-slate">{runway.lastCoveredDate || "—"}</div>
          </div>
          <div>
            <div className="font-mono text-xs uppercase text-stone-500">First new date</div>
            <div className="text-lg text-awe-slate">{runway.nextPublishDate}</div>
          </div>
          <div>
            <div className="font-mono text-xs uppercase text-stone-500">Selected</div>
            <div className="text-lg text-awe-slate">{selected.size}</div>
          </div>
        </Card>
      )}

      {result && (
        <Card className={problems ? "border-red-200 bg-red-50" : "bg-emerald-50"}>
          <p className={`text-sm ${problems ? "text-red-700" : "text-emerald-800"}`}>{result}</p>
          {problems && (
            <ul className="mt-2 space-y-1 text-sm text-red-700">
              {problems.map((p) => (
                <li key={p.draftId}>
                  <Link href={`/draft/${p.draftId}`} className="font-mono text-xs underline">
                    {p.draftId.slice(0, 8)}
                  </Link>{" "}
                  — {p.errors.join("; ")}
                </li>
              ))}
            </ul>
          )}
          {problems && (
            <p className="mt-2 text-xs text-red-600">
              Nothing was published. A partial publish would leave gaps in the runway, so the whole
              batch is rejected until every draft passes.
            </p>
          )}
        </Card>
      )}

      {!approved ? (
        <p className="text-stone-500">Loading…</p>
      ) : approved.length === 0 ? (
        <Card className="text-stone-500">
          Nothing approved yet. Approve drafts from the{" "}
          <Link href="/" className="text-awe-teal underline">runway</Link>.
        </Card>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={selectAll}>Select all {approved.length}</Button>
            <Button variant="ghost" onClick={clear}>Clear</Button>
            <Button
              className="ml-auto px-5 py-2"
              disabled={busy || selected.size === 0}
              onClick={publish}
            >
              {busy ? "Publishing…" : `Publish ${selected.size || ""}`.trim()}
            </Button>
          </div>

          <Card className="p-0">
            {approved.map((d) => (
              <DraftRow key={d.id} draft={d} selectable selected={selected.has(d.id)} onSelect={toggle} />
            ))}
          </Card>

          {ordered.length > 0 && runway && (
            <Card>
              <h2 className="mb-2 font-serif text-lg text-awe-slate">Schedule preview</h2>
              <ol className="space-y-1 text-sm">
                {ordered.map((d, i) => (
                  <li key={d.id} className="flex gap-3">
                    <span className="w-24 shrink-0 font-mono text-xs text-stone-500">
                      {addDays(runway.nextPublishDate, i)}
                    </span>
                    <span className="truncate text-stone-700">{d.title}</span>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
