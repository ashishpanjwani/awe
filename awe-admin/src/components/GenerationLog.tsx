"use client";

import { Card, ScoreBadge } from "@/components/ui";
import type { Draft } from "@/lib/types";

/// What turns a reviewer into an editor rather than a rubber stamp: how hard
/// the machine had to work for this wonder, and where it thinks the result is
/// weak. A draft that took four tries and scored 6 deserves a closer read
/// than one that passed first time at 9.
export function GenerationLog({ draft }: { draft: Draft }) {
  const log = draft.generationLog;
  if (!log) return null;

  const critique = log.critique;
  const attempts = log.attempts || [];

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="font-serif text-xl text-awe-slate">How this was made</h2>
        <ScoreBadge score={log.finalScore} />
        {log.belowThreshold && (
          <span className="rounded bg-red-100 px-2 py-0.5 font-mono text-xs text-red-700">
            below the quality bar
          </span>
        )}
      </div>

      {critique && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Axis label="Novelty" value={critique.novelty} />
            <Axis label="Specificity" value={critique.specificity} />
            <Axis label="Craft" value={critique.craft} />
            <Axis label="Title" value={critique.titleQuality} />
          </div>
          {critique.reasons && (
            <p className="rounded bg-stone-50 p-3 text-sm text-stone-700">
              <span className="font-mono text-xs uppercase text-stone-500">Critic: </span>
              {critique.reasons}
            </p>
          )}
          {critique.weakest && (
            <p className="text-xs text-stone-500">Weakest axis: {critique.weakest}</p>
          )}
        </div>
      )}

      {attempts.length > 0 && (
        <div>
          <p className="mb-1 font-mono text-xs uppercase tracking-wide text-stone-500">
            {attempts.length} attempt{attempts.length === 1 ? "" : "s"}
            {log.model && <span className="ml-2 normal-case">· {log.model}</span>}
          </p>
          <ol className="space-y-1 text-sm">
            {attempts.map((a) => (
              <li key={a.attempt} className="flex gap-2">
                <span className="font-mono text-xs text-stone-400">{a.attempt}</span>
                <span className="min-w-0 flex-1">
                  <span className={a.outcome === "accepted" ? "text-emerald-700" : "text-stone-600"}>
                    {a.outcome || "—"}
                  </span>
                  {a.title && <span className="text-stone-500"> · “{a.title}”</span>}
                  {a.detail && <span className="block text-xs text-stone-500">{a.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}

function Axis({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded bg-stone-50 px-2 py-1.5">
      <div className="font-mono text-[10px] uppercase tracking-wide text-stone-500">{label}</div>
      <div className={`text-lg ${value >= 7 ? "text-emerald-700" : value >= 5 ? "text-amber-700" : "text-red-700"}`}>
        {value || "—"}
      </div>
    </div>
  );
}
