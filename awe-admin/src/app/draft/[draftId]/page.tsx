"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useDraft } from "@/lib/hooks";
import { Button, Card, StatusBadge } from "@/components/ui";
import { ImagePanel } from "@/components/ImagePanel";
import { GenerationLog } from "@/components/GenerationLog";
import { CATEGORIES, EMOTIONS, type Draft, type RegenerableField } from "@/lib/types";

export default function DraftPage({ params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = use(params);
  const { draft, loading, error } = useDraft(draftId);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const act = async (label: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(label); setNotice(null);
    try { await fn(); if (done) setNotice(done); }
    catch (e) { setNotice(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  if (loading) return <p className="text-stone-500">Loading…</p>;
  if (error) return <Card className="border-red-200 bg-red-50 text-red-700">{error}</Card>;
  if (!draft) return <Card>That draft no longer exists.</Card>;

  const readOnly = draft.status === "published";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/" className="text-sm text-awe-teal underline">← Runway</Link>
        {draft.batchId && (
          <Link href={`/batch/${draft.batchId}`} className="text-sm text-awe-teal underline">
            batch
          </Link>
        )}
        <StatusBadge status={draft.status} />
        {draft.publishedTo && (
          <span className="font-mono text-xs text-stone-500">published to {draft.publishedTo}</span>
        )}
        <div className="ml-auto flex gap-2">
          {draft.status === "failed" && (
            <Button
              variant="secondary"
              disabled={busy !== null}
              onClick={() => act("retry", () => api.retry(draft.id), "Re-queued.")}
            >
              {busy === "retry" ? "Re-queueing…" : "Retry"}
            </Button>
          )}
          {!readOnly && draft.status !== "failed" && (
            <>
              <Button
                variant="secondary"
                disabled={busy !== null}
                onClick={() => act("recritique", () => api.recritique(draft.id), "Re-scored.")}
              >
                {busy === "recritique" ? "Scoring…" : "Re-score"}
              </Button>
              <Button
                variant="danger"
                disabled={busy !== null || draft.status === "rejected"}
                onClick={() => act("reject", () => api.setStatus(draft.id, "rejected"))}
              >
                Reject
              </Button>
              <Button
                disabled={busy !== null || draft.status === "approved"}
                onClick={() => act("approve", () => api.setStatus(draft.id, "approved"))}
              >
                {draft.status === "approved" ? "Approved" : "Approve"}
              </Button>
            </>
          )}
        </div>
      </div>

      {draft.error && (
        <Card className="border-red-200 bg-red-50 text-sm text-red-700">{draft.error}</Card>
      )}
      {notice && <Card className="bg-stone-50 text-sm text-stone-700">{notice}</Card>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <ReaderPreview draft={draft} />
          <Editor draft={draft} readOnly={readOnly} />
        </div>
        <div className="space-y-6">
          <ImagePanel draft={draft} />
          <GenerationLog draft={draft} />
        </div>
      </div>
    </div>
  );
}

/// The story as the reader will meet it — parchment, DM Serif Display,
/// Source Sans 3. Paragraph breaks matter: the prompt demands four to six,
/// and a wall of text is obvious here in a way it never is in a textarea.
function ReaderPreview({ draft }: { draft: Draft }) {
  const paragraphs = (draft.story || "").split(/\n\n+/).filter(Boolean);
  return (
    <div className="overflow-hidden rounded-lg border border-stone-200">
      {draft.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={draft.imageUrl} alt="" className="aspect-[3/2] w-full object-cover" />
      )}
      <div className="bg-awe-bg px-6 py-6 text-awe-body">
        <p className="font-mono text-xs uppercase tracking-widest text-awe-muted">
          {draft.category} · {draft.emotion}
        </p>
        <h1 className="mt-2 font-serif text-3xl leading-tight text-awe-text">
          {draft.title || "Untitled"}
        </h1>
        <p className="mt-1 text-lg text-awe-muted">{draft.subtitle}</p>
        {draft.curiositySpark && (
          <p className="my-4 border-l-2 border-awe-terracotta pl-3 text-awe-text">
            {draft.curiositySpark}
          </p>
        )}
        <div className="story-preview mt-4">
          {paragraphs.length === 0
            ? <p className="italic text-awe-muted">No story yet.</p>
            : paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <p className="mt-5 font-mono text-xs text-awe-muted">
          {draft.place?.name}{draft.place?.country ? `, ${draft.place.country}` : ""}
          {" · "}{paragraphs.length} paragraph{paragraphs.length === 1 ? "" : "s"}
          {" · "}{(draft.story || "").split(/\s+/).filter(Boolean).length} words
          {paragraphs.length > 0 && (paragraphs.length < 4 || paragraphs.length > 6) && (
            <span className="ml-2 text-red-700">— outside the 4–6 paragraph target</span>
          )}
        </p>
      </div>
    </div>
  );
}

const TEXT_FIELDS: { field: keyof Draft & RegenerableField; label: string; rows: number }[] = [
  { field: "title", label: "Title", rows: 1 },
  { field: "subtitle", label: "Subtitle", rows: 2 },
  { field: "curiositySpark", label: "Curiosity spark", rows: 3 },
  { field: "story", label: "Story", rows: 18 },
];

function Editor({ draft, readOnly }: { draft: Draft; readOnly: boolean }) {
  return (
    <Card className="space-y-5">
      <h2 className="font-serif text-xl text-awe-slate">Edit</h2>
      {TEXT_FIELDS.map((f) => (
        <TextField key={f.field} draft={draft} field={f.field} label={f.label} rows={f.rows} readOnly={readOnly} />
      ))}
      <TagsField draft={draft} readOnly={readOnly} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField draft={draft} field="category" label="Category" options={CATEGORIES} readOnly={readOnly} />
        <SelectField draft={draft} field="emotion" label="Emotion" options={EMOTIONS} readOnly={readOnly} />
      </div>
      <PlaceField draft={draft} readOnly={readOnly} />
    </Card>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-xs uppercase tracking-wide text-stone-500">{children}</span>
  );
}

function TextField({ draft, field, label, rows, readOnly }: {
  draft: Draft; field: keyof Draft & RegenerableField; label: string; rows: number; readOnly: boolean;
}) {
  const initial = (draft[field] as string) || "";
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [err, setErr] = useState<string | null>(null);

  // Firestore is the source of truth: when a regenerate lands, or another
  // tab edits this draft, adopt the new value — but never clobber unsaved
  // local edits, which is why this compares against the last server value
  // rather than just assigning.
  const serverRef = useRef(initial);
  useEffect(() => {
    if (serverRef.current === initial) return;
    setValue((prev) => (prev === serverRef.current ? initial : prev));
    serverRef.current = initial;
  }, [initial]);

  const dirty = value !== initial;

  const save = async () => {
    setBusy("save"); setErr(null);
    try { await api.updateDraft(draft.id, { [field]: value } as Partial<Draft>); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  const regen = async () => {
    setBusy("regen"); setErr(null);
    try {
      const res = await api.regenerate(draft.id, field, instruction.trim() || undefined);
      if (res.conflict) setErr(`Heads up — the new version collides: ${res.conflict}`);
      setInstruction("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <Label>{label}</Label>
        {draft.editedFields?.includes(field) && (
          <span className="font-mono text-[10px] text-awe-terracotta">edited</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {dirty && !readOnly && (
            <Button onClick={save} disabled={busy !== null} className="px-2 py-1 text-xs">
              {busy === "save" ? "Saving…" : "Save"}
            </Button>
          )}
          {!readOnly && (
            <Button variant="ghost" onClick={regen} disabled={busy !== null} className="px-2 py-1 text-xs">
              {busy === "regen" ? "Rewriting…" : "Regenerate"}
            </Button>
          )}
        </div>
      </div>
      <textarea
        value={value}
        rows={rows}
        readOnly={readOnly}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm leading-relaxed focus:border-awe-teal focus:outline-none read-only:bg-stone-50"
      />
      {!readOnly && (
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Optional: tell the model what to change before regenerating"
          className="mt-1 w-full rounded border border-stone-200 px-2 py-1 text-xs text-stone-600 focus:border-awe-teal focus:outline-none"
        />
      )}
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}

function TagsField({ draft, readOnly }: { draft: Draft; readOnly: boolean }) {
  const initial = (draft.tags || []).join(", ");
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = value !== initial;

  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <Label>Tags</Label>
        {dirty && !readOnly && (
          <Button
            className="ml-auto px-2 py-1 text-xs"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.updateDraft(draft.id, {
                  tags: value.split(",").map((t) => t.trim()).filter(Boolean),
                });
              } finally { setBusy(false); }
            }}
          >
            {busy ? "Saving…" : "Save"}
          </Button>
        )}
      </div>
      <input
        value={value}
        readOnly={readOnly}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-awe-teal focus:outline-none read-only:bg-stone-50"
      />
    </div>
  );
}

function SelectField({ draft, field, label, options, readOnly }: {
  draft: Draft; field: "category" | "emotion"; label: string;
  options: readonly string[]; readOnly: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <Label>{label}</Label>
      <select
        value={(draft[field] as string) || ""}
        disabled={readOnly || busy}
        onChange={async (e) => {
          setBusy(true);
          try { await api.updateDraft(draft.id, { [field]: e.target.value } as Partial<Draft>); }
          finally { setBusy(false); }
        }}
        className="mt-1 w-full rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-awe-teal focus:outline-none disabled:bg-stone-50"
      >
        <option value="">—</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function PlaceField({ draft, readOnly }: { draft: Draft; readOnly: boolean }) {
  const p = draft.place;
  const [form, setForm] = useState({
    name: p?.name || "", country: p?.country || "", region: p?.region || "",
    lat: String(p?.lat ?? ""), lon: String(p?.lon ?? ""),
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      await api.updateDraft(draft.id, {
        place: {
          name: form.name.trim(), country: form.country.trim(), region: form.region.trim(),
          lat: Number(form.lat), lon: Number(form.lon),
        },
      });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <Label>Place</Label>
        {!readOnly && (
          <Button className="ml-auto px-2 py-1 text-xs" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Save place"}
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {(["name", "country", "region", "lat", "lon"] as const).map((k) => (
          <input
            key={k}
            value={form[k]}
            readOnly={readOnly}
            placeholder={k}
            onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
            className="rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-awe-teal focus:outline-none read-only:bg-stone-50"
          />
        ))}
      </div>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}
