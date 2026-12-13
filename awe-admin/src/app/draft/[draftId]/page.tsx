"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useDraft } from "@/lib/hooks";
import { Button, CategoryChip, Chip, EmotionChip, Spinner } from "@/components/ui";
import { InlineEdit } from "@/components/InlineEdit";
import { ImagesModal } from "@/components/ImagesModal";
import { DetailsModal } from "@/components/DetailsModal";
import { Modal } from "@/components/PublishModal";
import { MAX_WORDS, paragraphs, wordCount, SCORE_THRESHOLD } from "@/lib/design";
import { REGENERABLE, type Draft, type RegenerableField } from "@/lib/types";

export default function DraftPage({ params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = use(params);
  const router = useRouter();
  const { draft, loading, error } = useDraft(draftId);
  const [images, setImages] = useState(false);
  const [details, setDetails] = useState(false);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center"><Spinner className="text-lg text-muted" /></div>;
  }
  if (error) {
    return <div className="p-10"><div className="rounded-xl border border-badline bg-badbg px-4 py-3 text-badink">{error}</div></div>;
  }
  if (!draft) return <div className="p-10 text-muted">That draft no longer exists.</div>;

  return (
    <div className="flex min-h-screen flex-col xl:flex-row">
      <ReadingColumn
        draft={draft}
        onBack={() => router.push(draft.batchId ? `/batch/${draft.batchId}` : "/")}
        onImages={() => setImages(true)}
        onDetails={() => setDetails(true)}
      />
      <CritiqueRail draft={draft} />
      {images && <ImagesModal draft={draft} onClose={() => setImages(false)} />}
      {details && <DetailsModal draft={draft} onClose={() => setDetails(false)} />}
    </div>
  );
}

function ReadingColumn({ draft, onBack, onImages, onDetails }: {
  draft: Draft; onBack: () => void; onImages: () => void; onDetails: () => void;
}) {
  const paras = paragraphs(draft.story);
  const words = wordCount(draft.story);
  const overLong = words > MAX_WORDS;
  const paraOff = paras.length > 0 && (paras.length < 3 || paras.length > 5);
  const readOnly = draft.status === "published";

  return (
    <div className="min-w-0 max-w-[760px] flex-1 px-6 pb-20 pt-[30px] sm:px-[38px]">
      <button onClick={onBack} className="mb-5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted hover:text-teal">
        ‹ Back to batch
      </button>

      {/* Same shape as the hero on the phone: full width × 64% of the screen
          height, object-cover. On a 390×844 phone that's 390×540, so this
          crop is what readers will actually see. */}
      <div className="relative mb-2 aspect-[390/540] w-full max-w-[390px] overflow-hidden rounded-[14px]">
        {draft.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={draft.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center border border-dashed border-blankline bg-blank">
            <span className="text-[14px] text-muted">No photograph — this draft cannot publish</span>
          </div>
        )}
        {!readOnly && (
          <button
            onClick={onImages}
            className="absolute bottom-3 right-3 flex items-center gap-2 rounded-[20px] bg-[rgba(20,37,46,.88)] px-4 py-2.5 font-sans text-[12.5px] font-semibold text-white hover:bg-shell"
          >
            <i className="fa-solid fa-image text-[11px]" />
            {draft.imageUrl ? "Replace photograph" : "Choose a photograph"}
          </button>
        )}
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
        {draft.imageSource && draft.imageSource !== "none" && (
          <span className="rounded-[10px] bg-spark px-2 py-[3px] font-semibold uppercase tracking-[0.1em] text-teal">
            {draft.imageSource}
          </span>
        )}
        {draft.imageAttribution}
      </div>

      <button onClick={onDetails} disabled={readOnly} className="mb-4 flex flex-wrap items-center gap-2 text-left disabled:cursor-default">
        <CategoryChip category={draft.category} />
        <EmotionChip emotion={draft.emotion} />
        {draft.place?.name && (
          <Chip label={`${draft.place.name} · ${draft.place.country}`} />
        )}
        {!readOnly && <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">edit ›</span>}
      </button>

      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <InlineEdit draft={draft} field="title" inputClass="font-serif text-[30px] text-slate">
            <h1 className="font-serif text-[33px] leading-[1.1] text-slate">
              {draft.title || <span className="italic text-muted">Untitled</span>}
            </h1>
          </InlineEdit>
        </div>
        {draft.editedFields?.includes("title") && (
          <span className="mt-4 flex-none rounded-[10px] bg-pill px-2 py-[3px] font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-pillink">
            Edited by hand
          </span>
        )}
      </div>

      <InlineEdit draft={draft} field="subtitle" textarea rows={2} inputClass="font-serif text-[17px] italic text-muted">
        <p className="font-serif text-[18px] italic leading-[1.45] text-muted">{draft.subtitle}</p>
      </InlineEdit>

      <div className="my-5 h-0.5 w-10 bg-gold" />

      {/* The paragraph count is the tell for the most common failure: a story
          the model delivered as one undifferentiated block. */}
      <div
        className="mb-6 flex items-center gap-4 rounded-[11px] px-4 py-3"
        style={{ background: paraOff || overLong ? "#FBEDED" : "#F3EEE3" }}
      >
        <span className={`text-[12.5px] ${words > MAX_WORDS ? "text-bad" : "text-body"}`}>
          <b>{words}</b> words{words > MAX_WORDS && <> — over the {MAX_WORDS} limit</>}
        </span>
        <span className="h-3.5 w-px bg-[#DCD1BC]" />
        <span className={`text-[12.5px] ${paraOff ? "text-bad" : "text-body"}`}>
          <b>{paras.length}</b> paragraph{paras.length === 1 ? "" : "s"}
          {paraOff && <> — outside the 3–5 target</>}
        </span>
      </div>

      <InlineEdit draft={draft} field="story" textarea rows={20} inputClass="text-[15px] leading-[1.7]">
        <div>
          {paras.length === 0
            ? <p className="italic text-muted">No story yet.</p>
            : paras.map((p, i) => (
                <p key={i} className="mb-4 font-sans text-[16.5px] leading-[1.76] text-body">{p}</p>
              ))}
        </div>
      </InlineEdit>

      <div className="my-7 rounded-[14px] bg-spark p-5">
        <div className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-teal">✦ Curiosity spark</div>
        <InlineEdit draft={draft} field="curiositySpark" textarea rows={3} inputClass="text-[15px]">
          <div className="font-sans text-base leading-[1.6] text-sparkink">{draft.curiositySpark}</div>
        </InlineEdit>
      </div>

      {!readOnly && <ActionBar draft={draft} />}
    </div>
  );
}

function ActionBar({ draft }: { draft: Draft }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);

  const act = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label); setErr(null);
    try { await fn(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  const approved = draft.status === "approved";
  const rejected = draft.status === "rejected";

  return (
    <div className="sticky bottom-4 z-10">
      <div className="flex gap-2.5 rounded-[30px] border border-line bg-[rgba(253,251,246,.96)] p-3 shadow-[0_8px_22px_-12px_rgba(50,40,20,.3)] backdrop-blur">
        <button
          onClick={() => act("approve", () => api.setStatus(draft.id, approved ? "review" : "approved"))}
          disabled={busy !== null}
          className={`h-[46px] flex-1 rounded-[23px] font-sans text-[14.5px] font-semibold transition disabled:opacity-50 ${
            approved ? "border border-ok bg-okbg text-okink" : "bg-slate text-white hover:bg-teal"
          }`}
        >
          {busy === "approve" ? "…" : approved ? "Approved" : "Approve"}
        </button>
        <button
          onClick={() => setConfirmReject(true)}
          disabled={busy !== null || rejected}
          className={`h-[46px] flex-none rounded-[23px] px-5 font-sans text-sm font-semibold transition disabled:opacity-50 ${
            rejected ? "border border-blankline bg-pill text-pillink" : "border border-line bg-white text-ink hover:border-teal"
          }`}
        >
          {rejected ? "Set aside" : "Reject"}
        </button>
        <button
          onClick={() => act("rescore", () => api.recritique(draft.id))}
          disabled={busy !== null}
          className="h-[46px] flex-none rounded-[23px] border border-line bg-white px-4.5 font-sans text-sm font-semibold text-ink transition hover:border-teal disabled:opacity-50"
        >
          {busy === "rescore" ? "Scoring…" : "Re-score"}
        </button>
      </div>
      {err && <p className="mt-2 px-3 text-[13px] text-bad">{err}</p>}

      {confirmReject && (
        <RejectModal
          draft={draft}
          onClose={() => setConfirmReject(false)}
          onDone={(replacementId) => {
            setConfirmReject(false);
            router.push(replacementId && draft.batchId ? `/batch/${draft.batchId}` : "/");
          }}
        />
      )}
    </div>
  );
}

/// Rejecting discards a day of content, so it queues a replacement in the
/// same slot rather than leaving the batch one short. That costs a
/// generation, which is why it asks first.
function RejectModal({ draft, onClose, onDone }: {
  draft: Draft; onClose: () => void; onDone: (replacementId: string | null) => void;
}) {
  const [reason, setReason] = useState("");
  const [replace, setReplace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const go = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await api.reject(draft.id, reason.trim() || undefined);
      onDone(res.replacementId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} width="max-w-[480px]">
      <h2 className="mb-1.5 font-serif text-[24px] text-ink">Reject this wonder?</h2>
      <p className="mb-4 text-[14.5px] leading-relaxed text-muted">
        {replace
          ? "A fresh wonder is queued into the same slot straight away, so the batch stays fourteen days long. It will avoid this subject — rejected topics still block duplicates."
          : "The batch will be one day short. You can generate more later."}
      </p>

      <label className="mb-4 flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={replace}
          onChange={(e) => setReplace(e.target.checked)}
          className="mt-0.5 h-4 w-4 flex-none accent-slate"
        />
        <span className="text-[14px] text-body">Generate a replacement</span>
      </label>

      <label className="eyebrow-sm mb-1.5 block">Why, for your own notes (optional)</label>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Dull, wrong tone, already covered…"
        className="field mb-5"
      />

      {err && <p className="mb-3 text-[13.5px] text-bad">{err}</p>}

      <div className="flex gap-2.5">
        <Button variant="secondary" onClick={onClose} className="h-12 flex-1">Keep it</Button>
        <Button onClick={go} disabled={busy} className="h-12 flex-[2]">
          {busy ? "Rejecting…" : replace ? "Reject and replace" : "Reject"}
        </Button>
      </div>
    </Modal>
  );
}

const AXES = [
  ["Novelty", "novelty"], ["Specificity", "specificity"],
  ["Craft", "craft"], ["Title", "titleQuality"],
] as const;

function CritiqueRail({ draft }: { draft: Draft }) {
  const log = draft.generationLog;
  const critique = log?.critique;
  const overall = log?.finalScore ?? critique?.overall ?? null;
  const attempts = log?.attempts || [];

  return (
    <aside className="w-full flex-none border-t border-line bg-cream px-6 pb-16 pt-[30px] xl:w-[370px] xl:border-l xl:border-t-0">
      <div className="mb-4 flex items-baseline gap-2.5">
        <span className={`font-serif text-[40px] leading-none ${overall !== null && overall <= SCORE_THRESHOLD ? "text-gold" : "text-ink"}`}>
          {overall ?? "—"}
        </span>
        <span className="text-[15px] text-muted">/ 10 overall</span>
        {log?.belowThreshold && (
          <span className="ml-auto rounded-xl bg-badbg px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-bad">
            Below bar
          </span>
        )}
      </div>

      {critique && (
        <div className="mb-6 flex flex-col gap-2.5">
          {AXES.map(([label, key]) => {
            const n = critique[key] ?? 0;
            return (
              <div key={key} className="flex items-center gap-3">
                <span className="w-[74px] flex-none text-[12.5px] text-body">{label}</span>
                <div className="h-[7px] flex-1 rounded-full bg-[#E7DECC]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${n * 10}%`, background: n >= 9 ? "#3F7A55" : n <= 6 ? "#A9761F" : "#1D4257" }}
                  />
                </div>
                <span className="w-5 text-right font-mono text-[11.5px] text-muted">{n || "—"}</span>
              </div>
            );
          })}
        </div>
      )}

      {critique?.reasons && (
        <div className="mb-6 rounded-xl border border-rule bg-white p-4">
          <div className="eyebrow-sm mb-2.5">Critic said</div>
          <div className="text-[14.5px] leading-[1.6] text-body">{critique.reasons}</div>
          {critique.weakest && (
            <div className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">
              Weakest: {critique.weakest}
            </div>
          )}
        </div>
      )}

      {log?.trimmedFrom && (
        <div className="mb-6 rounded-xl border border-rule bg-white p-4">
          <div className="eyebrow-sm mb-1.5">Trimmed</div>
          <div className="text-[13.5px] leading-relaxed text-body">
            Came back at {log.trimmedFrom} words and was cut to {log.words}. Worth a read for
            anything the trim broke.
          </div>
        </div>
      )}

      {attempts.length > 0 && (
        <>
          <div className="eyebrow-sm mb-2.5">Generation · {attempts.length} attempts</div>
          <div className="mb-6 flex flex-col">
            {attempts.map((a) => {
              const ok = a.outcome === "accepted";
              return (
                <div key={a.attempt} className="flex gap-3 border-b border-rule2 py-2.5 last:border-0">
                  <span className="w-5 flex-none pt-px font-mono text-[11.5px] text-muted">{a.attempt}</span>
                  <div className="min-w-0 flex-1">
                    <div className={`font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] ${ok ? "text-ok" : "text-bad"}`}>
                      {a.outcome}
                    </div>
                    {a.detail && <div className="mt-0.5 text-[12.5px] leading-[1.45] text-muted">{a.detail}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {draft.status !== "published" && <RegeneratePanel draft={draft} />}
    </aside>
  );
}

const FIELD_LABEL: Record<RegenerableField, string> = {
  title: "Title", subtitle: "Subtitle", story: "Story",
  curiositySpark: "Spark", tags: "Tags", imageSearchQuery: "Image query",
};

function RegeneratePanel({ draft }: { draft: Draft }) {
  const [field, setField] = useState<RegenerableField>("title");
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const run = async () => {
    setBusy(true); setNote(null);
    try {
      const res = await api.regenerate(draft.id, field, instruction.trim() || undefined);
      setInstruction("");
      setNote(res.conflict ? `Careful — the new version collides: ${res.conflict}` : `Rewrote the ${FIELD_LABEL[field].toLowerCase()}.`);
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="eyebrow-sm mb-2.5">Rewrite a field</div>
      <div className="mb-3 flex flex-wrap gap-[7px]">
        {REGENERABLE.map((f) => (
          <button
            key={f}
            onClick={() => setField(f)}
            className={`rounded-[17px] px-3 py-2 font-sans text-[12.5px] font-semibold transition ${
              field === f ? "border border-slate bg-slate text-white" : "border border-line bg-white text-body hover:border-teal"
            }`}
          >
            {FIELD_LABEL[f]}
          </button>
        ))}
      </div>
      <input
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        placeholder="Optional: shorter, less flowery…"
        className="field mb-2.5 h-[42px]"
      />
      <Button onClick={run} disabled={busy} variant="secondary" className="flex h-11 w-full items-center justify-center gap-2 border-slate text-slate">
        {busy ? <Spinner className="text-xs" /> : <i className="fa-solid fa-wand-magic-sparkles text-xs" />}
        {busy ? "Rewriting…" : `Rewrite the ${FIELD_LABEL[field].toLowerCase()}`}
      </Button>
      {note && <p className="mt-2 text-[12.5px] leading-[1.5] text-muted">{note}</p>}
      <p className="mt-2 text-[12.5px] leading-[1.5] text-muted">
        Replaces that field only. Your hand edits stay marked.
      </p>
    </>
  );
}
