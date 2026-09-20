"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useDraftsByStatus } from "@/lib/hooks";
import { Page } from "@/components/Shell";
import { Button } from "@/components/ui";
import { attempts } from "@/lib/design";
import type { Draft } from "@/lib/types";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const spell = (n: number) => (n <= 10 ? WORDS[n] : String(n));

export default function FailedPage() {
  const { drafts } = useDraftsByStatus("failed");
  const n = drafts?.length ?? 0;

  return (
    <Page max="max-w-[820px]">
      <h1 className="mb-1.5 font-serif text-[30px] leading-[1.1] text-ink">
        {!drafts ? "Loading…" : n === 0 ? "Nothing failed" : `${spell(n)} didn’t make it`}
      </h1>
      <p className="mb-6 text-[15px] text-muted">
        {n === 0
          ? "Every wonder in every batch generated cleanly."
          : "Generation stopped after five attempts. Retrying starts again from scratch."}
      </p>

      <div className="flex flex-col gap-3">
        {(drafts || []).map((d) => <FailedCard key={d.id} draft={d} />)}
      </div>
    </Page>
  );
}

function FailedCard({ draft }: { draft: Draft }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const log = draft.generationLog?.attempts || [];

  // A failed draft has no title worth showing, so identify it by what it kept
  // colliding with — that is the actionable part.
  const lastDetail = [...log].reverse().find((a) => a.detail)?.detail;

  const retry = async () => {
    setBusy(true); setErr(null);
    try { await api.retry(draft.id); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <div className="rounded-xl border border-line border-l-[3px] border-l-bad bg-white px-5 py-4">
      <div className="mb-2.5 flex items-center gap-2.5">
        <span className="rounded-xl bg-badbg px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-bad">
          Failed
        </span>
        <span className="font-mono text-[11px] text-muted">
          {attempts(draft)} attempt{attempts(draft) === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mb-2 font-serif text-lg leading-tight text-ink">
        {draft.title || log[0]?.title || "An unnamed subject"}
      </div>
      <div className="mb-3.5 text-sm leading-[1.55] text-muted">
        {draft.error || lastDetail || "Generation did not complete."}
      </div>

      {log.length > 0 && (
        <details className="mb-3.5">
          <summary className="eyebrow-sm cursor-pointer">Every attempt</summary>
          <ol className="mt-2 space-y-1.5">
            {log.map((a) => (
              <li key={a.attempt} className="flex gap-2.5 text-[13px]">
                <span className="w-4 flex-none font-mono text-[11.5px] text-muted">{a.attempt}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-bad">
                    {a.outcome}
                  </span>
                  {a.detail && <span className="block text-muted">{a.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {err && <p className="mb-2 text-[13px] text-bad">{err}</p>}
      <Button variant="quiet" onClick={retry} disabled={busy} className="h-[38px]">
        {busy ? "Re-queueing…" : "Retry"}
      </Button>
    </div>
  );
}
