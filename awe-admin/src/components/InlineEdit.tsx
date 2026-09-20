"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Draft } from "@/lib/types";

/// Click the text to edit it. The display state is the reader's own
/// typography, so the default mode is reading rather than form-filling — you
/// drop into editing only where you actually want to change something.
export function InlineEdit({
  draft, field, children, textarea, rows = 6, className = "", inputClass = "",
}: {
  draft: Draft;
  field: "title" | "subtitle" | "story" | "curiositySpark";
  children: React.ReactNode;
  textarea?: boolean;
  rows?: number;
  className?: string;
  inputClass?: string;
}) {
  const server = (draft[field] as string) || "";
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(server);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement | HTMLInputElement>(null);

  // Adopt regenerated text from Firestore while not editing; never clobber
  // an edit in progress.
  useEffect(() => { if (!editing) setValue(server); }, [server, editing]);
  useEffect(() => { if (editing) ref.current?.focus(); }, [editing]);

  const save = async () => {
    if (value === server) { setEditing(false); return; }
    setBusy(true); setErr(null);
    try {
      await api.updateDraft(draft.id, { [field]: value } as Partial<Draft>);
      setEditing(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  const cancel = () => { setValue(server); setEditing(false); setErr(null); };

  if (!editing) {
    return (
      <div
        onClick={() => setEditing(true)}
        title="Click to edit"
        className={`-mx-2 cursor-text rounded-lg px-2 py-1.5 transition hover:bg-white/60 ${className}`}
      >
        {children}
      </div>
    );
  }

  const Field = textarea ? "textarea" : "input";
  return (
    <div className={`-mx-2 px-2 py-1.5 ${className}`}>
      <Field
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ref={ref as any}
        value={value}
        rows={textarea ? rows : undefined}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setValue(e.target.value)}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === "Escape") cancel();
          if (e.key === "Enter" && !textarea) save();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
        }}
        className={`w-full rounded-[10px] border border-teal bg-white px-3 py-2.5 outline-none ${inputClass}`}
      />
      <div className="mt-2 flex items-center gap-2">
        <button
          onClick={save}
          disabled={busy}
          className="rounded-full bg-slate px-3.5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-teal disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save"}
        </button>
        <button onClick={cancel} className="font-sans text-xs font-semibold text-muted hover:text-ink">
          Cancel
        </button>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          {textarea ? "⌘↵ to save · esc to cancel" : "↵ to save · esc to cancel"}
        </span>
      </div>
      {err && <p className="mt-1 text-xs text-bad">{err}</p>}
    </div>
  );
}
