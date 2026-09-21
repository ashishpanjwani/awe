"use client";

import { useEffect, useRef, useState } from "react";

/// Click to edit, save or cancel. Unlike InlineEdit this is not bound to a
/// draft: the caller supplies the value and decides what saving means, so it
/// works for film fields, shot fields, and anything else.
export function EditableText({
  value, onSave, children, textarea, rows = 4, inputClass = "", className = "", placeholder,
}: {
  value: string;
  onSave: (next: string) => Promise<unknown>;
  children: React.ReactNode;
  textarea?: boolean;
  rows?: number;
  inputClass?: string;
  className?: string;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement | HTMLInputElement>(null);

  // Adopt regenerated values from the server while idle, never mid-edit.
  const serverRef = useRef(value);
  useEffect(() => {
    if (serverRef.current === value) return;
    if (!editing) setDraft(value);
    serverRef.current = value;
  }, [value, editing]);

  useEffect(() => { if (editing) ref.current?.focus(); }, [editing]);

  const save = async () => {
    if (draft === value) { setEditing(false); return; }
    setBusy(true); setErr(null);
    try {
      await onSave(draft);
      setEditing(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  const cancel = () => { setDraft(value); setEditing(false); setErr(null); };

  if (!editing) {
    return (
      <div
        onClick={() => setEditing(true)}
        title="Click to edit"
        className={`-mx-2 cursor-text rounded-lg px-2 py-1.5 transition hover:bg-white/70 ${className}`}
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
        value={draft}
        rows={textarea ? rows : undefined}
        placeholder={placeholder}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setDraft(e.target.value)}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === "Escape") cancel();
          if (e.key === "Enter" && !textarea) save();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
        }}
        className={`w-full rounded-[10px] border border-teal bg-white px-3 py-2.5 text-[14.5px] outline-none ${inputClass}`}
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
          {textarea ? "⌘↵ save · esc cancel" : "↵ save · esc cancel"}
        </span>
      </div>
      {err && <p className="mt-1 text-xs text-bad">{err}</p>}
    </div>
  );
}
