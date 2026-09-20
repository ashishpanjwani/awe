"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Modal } from "@/components/PublishModal";
import { Button } from "@/components/ui";
import { CATEGORIES, EMOTIONS, type Draft } from "@/lib/types";

/// Category, emotion, place and tags. They live behind the chips rather than
/// in the reading column, because they are metadata the editor corrects
/// occasionally, not prose they judge every time.
export function DetailsModal({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const [category, setCategory] = useState(draft.category || "");
  const [emotion, setEmotion] = useState(draft.emotion || "");
  const [tags, setTags] = useState((draft.tags || []).join(", "));
  const [place, setPlace] = useState({
    name: draft.place?.name || "",
    country: draft.place?.country || "",
    region: draft.place?.region || "",
    lat: String(draft.place?.lat ?? ""),
    lon: String(draft.place?.lon ?? ""),
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      await api.updateDraft(draft.id, {
        category: category as Draft["category"],
        emotion: emotion as Draft["emotion"],
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        place: {
          name: place.name.trim(),
          country: place.country.trim(),
          region: place.region.trim(),
          lat: Number(place.lat),
          lon: Number(place.lon),
        },
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return (
    <Modal onClose={onClose} width="max-w-[560px]">
      <h2 className="mb-5 font-serif text-2xl text-ink">Details</h2>

      <div className="mb-4 grid grid-cols-2 gap-3">
        <div>
          <label className="eyebrow-sm mb-1.5 block">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field h-11">
            <option value="">—</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="eyebrow-sm mb-1.5 block">Emotion</label>
          <select value={emotion} onChange={(e) => setEmotion(e.target.value)} className="field h-11">
            <option value="">—</option>
            {EMOTIONS.map((e2) => <option key={e2} value={e2}>{e2.replace("_", " ")}</option>)}
          </select>
        </div>
      </div>

      <label className="eyebrow-sm mb-1.5 block">Tags</label>
      <input
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        placeholder="comma, separated, keywords"
        className="field mb-4"
      />

      <label className="eyebrow-sm mb-1.5 block">Place</label>
      <div className="mb-1 grid grid-cols-3 gap-2">
        {(["name", "country", "region"] as const).map((k) => (
          <input
            key={k}
            value={place[k]}
            placeholder={k}
            onChange={(e) => setPlace((p) => ({ ...p, [k]: e.target.value }))}
            className="field"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["lat", "lon"] as const).map((k) => (
          <input
            key={k}
            value={place[k]}
            placeholder={k === "lat" ? "latitude" : "longitude"}
            onChange={(e) => setPlace((p) => ({ ...p, [k]: e.target.value }))}
            className="field"
          />
        ))}
      </div>
      <p className="mt-2 text-[12.5px] text-muted">
        The globe in the reader app pins each wonder by these coordinates, so 0,0 blocks publishing.
      </p>

      {err && <p className="mt-3 text-[13.5px] text-bad">{err}</p>}

      <div className="mt-6 flex gap-2.5">
        <Button variant="secondary" onClick={onClose} className="h-12 flex-1">Cancel</Button>
        <Button onClick={save} disabled={busy} className="h-12 flex-[2]">
          {busy ? "Saving…" : "Save details"}
        </Button>
      </div>
    </Modal>
  );
}
