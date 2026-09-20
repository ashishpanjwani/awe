"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { formatDay } from "@/lib/design";
import { Button } from "@/components/ui";
import type { Draft } from "@/lib/types";

/// Publishing is the only irreversible action here — readers see the first
/// one tomorrow — so it gets a confirm step that states the consequence
/// plainly rather than a toast and an undo that cannot exist.
export function PublishModal({
  drafts: liveDrafts, dates: liveDates, onClose, onPublished,
}: {
  drafts: Draft[];
  dates: string[];
  onClose: () => void;
  onPublished: (firstDate: string, count: number) => void;
}) {
  // Frozen on open. The approved list behind this dialog is a live Firestore
  // listener, and publishing removes drafts from it — the server's write lands
  // before the callable returns, so following it would empty this dialog out
  // from under the confirmation the editor is still reading.
  const [frozen] = useState(() => ({ drafts: liveDrafts, dates: liveDates }));
  const drafts = frozen.drafts;
  const dates = frozen.dates;

  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<{ draftId: string; errors: string[] }[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const blocked = problems !== null;
  const byId = new Map(problems?.map((p) => [p.draftId, p.errors]) ?? []);

  const publish = async () => {
    setBusy(true); setProblems(null); setFailure(null);
    try {
      const res = await api.publish(drafts.map((d) => d.id));
      onPublished(res.firstDate, res.published.length);
    } catch (e) {
      if (e instanceof ApiError && e.problems) setProblems(e.problems);
      else setFailure(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return (
    <Modal onClose={onClose} width="max-w-[560px]">
      <h2 className="mb-1.5 font-serif text-[25px] leading-tight text-ink">
        {blocked
          ? `${problems.length} draft${problems.length === 1 ? "" : "s"} blocked the run`
          : `Publish ${drafts.length} wonder${drafts.length === 1 ? "" : "s"}`}
      </h2>
      <p className="mb-5 text-[14.5px] leading-relaxed text-muted">
        {blocked
          ? "Every selected draft is written together or none is, so readers never see a gap."
          : `They will appear one per day from ${formatDay(dates[0])}. Readers see the first one tomorrow morning. This cannot be undone.`}
      </p>

      {blocked && (
        <div className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-4">
          <div className="mb-1.5 font-sans text-[13.5px] font-semibold text-bad">Nothing was published.</div>
          <div className="text-[13.5px] leading-relaxed text-badink">
            Fix the drafts below and try again.
          </div>
        </div>
      )}

      {failure && (
        <div className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-3 text-[13.5px] text-badink">
          {failure}
        </div>
      )}

      <div className="mb-5 flex flex-col gap-0.5">
        {drafts.map((d, i) => {
          const errs = byId.get(d.id);
          return (
            <div
              key={d.id}
              className={`flex items-center gap-3.5 rounded-[10px] px-3.5 py-3 ${errs ? "bg-badbg" : ""}`}
            >
              <span className={`w-[54px] flex-none font-mono text-[11.5px] font-semibold ${errs ? "text-bad" : "text-muted"}`}>
                {formatDay(dates[i])}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-serif text-[15.5px] leading-tight text-ink">{d.title}</div>
                {errs && (
                  <div className="mt-1 flex items-center gap-1.5 text-[12.5px] text-bad">
                    <i className="fa-solid fa-circle-exclamation text-[10px]" />
                    {errs.join("; ")}
                  </div>
                )}
              </div>
              {errs && (
                <Link href={`/draft/${d.id}`} className="flex-none font-sans text-[12.5px] font-semibold text-bad hover:underline">
                  Fix ›
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex gap-2.5">
        <Button variant="secondary" onClick={onClose} className="h-12 flex-1">
          {blocked ? "Close" : "Not yet"}
        </Button>
        <Button onClick={publish} disabled={busy || blocked} className="h-12 flex-[2]">
          {busy ? "Publishing…" : blocked ? "Fix the blockers first" : `Publish, one a day from ${formatDay(dates[0])}`}
        </Button>
      </div>
    </Modal>
  );
}

export function Modal({
  children, onClose, width = "max-w-[880px]",
}: { children: React.ReactNode; onClose: () => void; width?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-8">
      <div onClick={onClose} className="absolute inset-0 animate-veil bg-[rgba(20,25,20,.55)]" />
      <div className={`relative max-h-full w-full overflow-y-auto rounded-[18px] bg-cream2 p-6 animate-sheetUp ${width}`}>
        {children}
      </div>
    </div>
  );
}
