"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Button, CopyButton, Spinner } from "@/components/ui";
import { EditableText } from "@/components/EditableText";
import {
  fullImagePrompt, shotDuration, timecode,
  REGENERABLE_SHOT_FIELDS, SHOT_FIELD_LABEL,
  type Film, type Shot, type RegenerableShotField,
} from "@/lib/film-types";

export function ShotCard({ film, shot, index }: { film: Film; shot: Shot; index: number }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [regenField, setRegenField] = useState<RegenerableShotField | null>(null);
  const [instruction, setInstruction] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const save = (fields: Partial<Shot>) => api.updateShot(film.id, index, fields);

  const toggle = async (key: "stillDone" | "clipDone") => {
    setBusy(key); setErr(null);
    try { await save({ [key]: !shot[key] } as Partial<Shot>); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  const regenerate = async () => {
    if (!regenField) return;
    setBusy("regen"); setErr(null);
    try {
      await api.regenerateShotField(film.id, index, regenField, instruction.trim() || undefined);
      setInstruction(""); setRegenField(null);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  const imagePrompt = fullImagePrompt(shot, film.styleBible);
  const complete = shot.stillDone && shot.clipDone;

  return (
    <div
      className="rounded-[14px] border bg-white p-5"
      style={{ borderColor: complete ? "#CFE0D3" : "#E0D6C4", borderLeft: `3px solid ${complete ? "#3F7A55" : "#E0D6C4"}` }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="font-serif text-2xl leading-none text-ink">{shot.n}</span>
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
          {timecode(shot.startSeconds)} – {timecode(shot.endSeconds)} · {shotDuration(shot)}s
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Check label="Still" on={shot.stillDone} busy={busy === "stillDone"} onClick={() => toggle("stillDone")} />
          <Check label="Clip" on={shot.clipDone} busy={busy === "clipDone"} onClick={() => toggle("clipDone")} />
        </div>
      </div>

      <EditableText
        value={shot.vo}
        onSave={(vo) => save({ vo })}
        textarea
        rows={3}
        className="mb-4"
        inputClass="font-sans text-[15px] leading-relaxed"
      >
        <p className="font-sans text-[15px] leading-[1.6] text-body">
          {shot.vo || <span className="italic text-muted">No narration on this shot.</span>}
        </p>
      </EditableText>

      <Field label="Image prompt" copyText={imagePrompt}>
        <EditableText
          value={shot.imagePrompt}
          onSave={(imagePrompt) => save({ imagePrompt })}
          textarea
          rows={4}
          inputClass="font-mono text-[12.5px] leading-relaxed"
        >
          <p className="font-mono text-[12.5px] leading-[1.6] text-body">
            {shot.imagePrompt}
            {film.styleBible && (
              // Shown greyed because it is the film's style sentence, not this
              // shot's — editing it here would be editing every shot.
              <span className="text-muted"> {film.styleBible}</span>
            )}
          </p>
        </EditableText>
      </Field>

      <Field label="Motion prompt" copyText={shot.motionPrompt}>
        <EditableText
          value={shot.motionPrompt}
          onSave={(motionPrompt) => save({ motionPrompt })}
          inputClass="font-mono text-[12.5px]"
        >
          <p className="font-mono text-[12.5px] text-body">{shot.motionPrompt}</p>
        </EditableText>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Audio cue" copyText={shot.audioCue}>
          <EditableText
            value={shot.audioCue}
            onSave={(audioCue) => save({ audioCue })}
            inputClass="font-mono text-[12.5px]"
          >
            <p className="font-mono text-[12.5px] text-body">{shot.audioCue}</p>
          </EditableText>
        </Field>

        <Field label="On-screen caption">
          <EditableText
            value={shot.caption}
            onSave={(caption) => save({ caption })}
            placeholder="Leave empty for a silent shot"
            inputClass="text-[14px]"
          >
            <p className="text-[14px] text-body">
              {shot.caption || <span className="italic text-muted">No caption — silent on screen.</span>}
            </p>
          </EditableText>
        </Field>
      </div>

      <div className="mt-4 border-t border-rule pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow-sm">Rewrite</span>
          {REGENERABLE_SHOT_FIELDS.map((f) => (
            <button
              key={f}
              onClick={() => setRegenField(regenField === f ? null : f)}
              className={`rounded-[15px] px-2.5 py-1 font-sans text-[12px] font-semibold transition ${
                regenField === f ? "border border-slate bg-slate text-white" : "border border-line bg-white text-body hover:border-teal"
              }`}
            >
              {SHOT_FIELD_LABEL[f]}
            </button>
          ))}
        </div>

        {regenField && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            <input
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder={`Optional: how should the ${SHOT_FIELD_LABEL[regenField].toLowerCase()} change?`}
              className="field h-10 min-w-0 flex-1"
            />
            <Button onClick={regenerate} disabled={busy !== null} className="h-10 flex-none">
              {busy === "regen" ? <Spinner className="text-xs" /> : `Rewrite ${SHOT_FIELD_LABEL[regenField].toLowerCase()}`}
            </Button>
          </div>
        )}
      </div>

      {err && <p className="mt-2 text-[12.5px] text-bad">{err}</p>}
    </div>
  );
}

function Field({ label, copyText, children }: {
  label: string; copyText?: string; children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <div className="mb-1 flex items-center gap-2">
        <span className="eyebrow-sm">{label}</span>
        {copyText !== undefined && <CopyButton text={copyText} className="ml-auto" />}
      </div>
      {children}
    </div>
  );
}

function Check({ label, on, busy, onClick }: {
  label: string; on: boolean; busy: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 font-sans text-[12px] font-semibold transition disabled:opacity-40 ${
        on ? "border-ok bg-okbg text-okink" : "border-line bg-white text-muted hover:border-teal"
      }`}
    >
      <i className={`fa-solid ${on ? "fa-circle-check" : "fa-circle"} text-[11px]`} />
      {label}
    </button>
  );
}
