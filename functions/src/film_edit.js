const { onCall, HttpsError } = require("firebase-functions/v2/https");

const {
  db, FieldValue, geminiApiKey, REGION,
  C_FILMS, FILM, MODEL_QUALITY, getAI,
} = require("./config");
const { tolerantJsonParse, countWords } = require("./util");
const { requireAdmin } = require("./admin");
const {
  generateFilmScript, generateFilmShots, withTimecodes, loadSourceWonder,
  shotCountFor, wordTargetFor, WORDS_PER_MINUTE, MIN_SECONDS, MAX_SECONDS,
} = require("./films");

const FILM_FIELDS = new Set([
  "hook", "styleBible", "endCard", "postCaption", "targetSeconds", "scriptVo",
  "musicMood", "ambientBed", "voiceDirection",
]);

const SHOT_FIELDS = new Set([
  "vo", "imagePrompt", "motionPrompt", "audioCue", "caption",
  "stillDone", "clipDone", "stillUrl", "clipUrl", "notes",
]);

const REGENERABLE_SHOT_FIELDS = new Set(["imagePrompt", "motionPrompt", "audioCue", "caption"]);

async function loadFilm(filmId) {
  if (!filmId || typeof filmId !== "string") {
    throw new HttpsError("invalid-argument", "filmId required");
  }
  const ref = db.collection(C_FILMS).doc(filmId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", `Film ${filmId} not found`);
  return { ref, film: snap.data() };
}

function scriptStats(vo) {
  const wordCount = countWords(vo);
  return { vo, wordCount, estimatedSeconds: Math.round((wordCount / WORDS_PER_MINUTE) * 60) };
}

// ── Editing the film ──────────────────────────────────────────────────────

exports.updateFilm = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { filmId, fields } = request.data || {};
    if (!fields || typeof fields !== "object") {
      throw new HttpsError("invalid-argument", "fields object required");
    }

    const { ref, film } = await loadFilm(filmId);
    const update = { updatedAt: FieldValue.serverTimestamp() };
    const touched = [];

    for (const [key, value] of Object.entries(fields)) {
      if (!FILM_FIELDS.has(key)) {
        throw new HttpsError("invalid-argument", `Field "${key}" is not editable`);
      }
      touched.push(key);

      if (key === "scriptVo") {
        update.script = scriptStats(String(value));
      } else if (key === "targetSeconds") {
        const seconds = Math.max(MIN_SECONDS, Math.min(MAX_SECONDS, Math.round(Number(value) || 90)));
        update.targetSeconds = seconds;
        update.shotCount = shotCountFor(seconds);
        // Re-tile whatever shots exist so the timeline still ends where the
        // film does. The shots themselves are untouched; only their timing
        // moves, which is what changing a runtime means.
        if (Array.isArray(film.shots) && film.shots.length) {
          update.shots = withTimecodes(film.shots, seconds).map((s, i) => ({
            ...film.shots[i], startSeconds: s.startSeconds, endSeconds: s.endSeconds,
          }));
        }
      } else if (["musicMood", "ambientBed", "voiceDirection"].includes(key)) {
        update[`audio.${key}`] = String(value);
      } else {
        update[key] = String(value);
      }
    }

    await ref.update(update);
    console.log(`[Film] ${filmId} edited: ${touched.join(", ")}`);
    return { filmId, updated: touched };
  }
);

exports.updateShot = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { filmId, shotIndex, fields } = request.data || {};
    if (!fields || typeof fields !== "object") {
      throw new HttpsError("invalid-argument", "fields object required");
    }
    for (const key of Object.keys(fields)) {
      if (!SHOT_FIELDS.has(key)) {
        throw new HttpsError("invalid-argument", `Shot field "${key}" is not editable`);
      }
    }

    const ref = db.collection(C_FILMS).doc(filmId);

    // Shots live in an array on the film, so two edits landing together would
    // otherwise clobber each other. Read and write inside a transaction.
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpsError("not-found", `Film ${filmId} not found`);
      const shots = [...(snap.data().shots || [])];
      const i = Number(shotIndex);
      if (!Number.isInteger(i) || i < 0 || i >= shots.length) {
        throw new HttpsError("invalid-argument", `shotIndex ${shotIndex} is out of range`);
      }

      const next = { ...shots[i], ...fields };
      // Retiming on a VO edit would shuffle every later shot underneath the
      // editor mid-sentence. Re-derive timecodes explicitly instead.
      shots[i] = next;
      tx.update(ref, { shots, updatedAt: FieldValue.serverTimestamp() });
      return { shot: next };
    });

    return { filmId, shotIndex, shot: result.shot };
  }
);

/// Recompute every timecode from the current VO split. Offered as its own
/// action because it moves things the editor may have deliberately set.
exports.retimeShots = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { filmId } = request.data || {};
    const { ref, film } = await loadFilm(filmId);
    if (!Array.isArray(film.shots) || !film.shots.length) {
      throw new HttpsError("failed-precondition", "This film has no shots yet");
    }

    const retimed = withTimecodes(film.shots, film.targetSeconds || 90)
      .map((s, i) => ({ ...film.shots[i], startSeconds: s.startSeconds, endSeconds: s.endSeconds }));

    await ref.update({ shots: retimed, updatedAt: FieldValue.serverTimestamp() });
    return { filmId, shots: retimed.length };
  }
);

exports.setFilmStatus = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { filmId, status } = request.data || {};
    const allowed = [FILM.REVIEW, FILM.IN_PRODUCTION, FILM.ASSEMBLED, FILM.PUBLISHED];
    if (!allowed.includes(status)) {
      throw new HttpsError("invalid-argument", `status must be one of ${allowed.join(", ")}`);
    }
    const { ref } = await loadFilm(filmId);
    await ref.update({ status, updatedAt: FieldValue.serverTimestamp() });
    return { filmId, status };
  }
);

exports.deleteFilm = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { filmId } = request.data || {};
    const { ref } = await loadFilm(filmId);
    await ref.delete();
    console.log(`[Film] ${filmId} deleted`);
    return { filmId, deleted: true };
  }
);

// ── Regeneration ──────────────────────────────────────────────────────────

/// Rewrite the script from the source wonder. Shots are left in place but
/// marked stale, because they no longer say what the script says — deleting
/// them would throw away production progress the editor may have made.
exports.regenerateFilmScript = onCall(
  {
    region: REGION, secrets: [geminiApiKey], timeoutSeconds: 300, memory: "512MiB",
  },
  async (request) => {
    await requireAdmin(request);
    const { filmId, instruction } = request.data || {};
    const { ref, film } = await loadFilm(filmId);

    const wonder = await loadSourceWonder(film.source.collection, film.source.id);

    const script = await generateFilmScript(
      instruction ? { ...wonder, story: `${wonder.story}\n\nThe editor asks specifically: ${instruction}` } : wonder,
      film.targetSeconds || 90,
      { model: MODEL_QUALITY }
    );

    await ref.update({
      hook: script.hook || "",
      styleBible: script.styleBible || film.styleBible || "",
      endCard: script.endCard || "",
      postCaption: script.postCaption || "",
      script: scriptStats(script.vo),
      "audio.musicMood": script.musicMood || "",
      "audio.ambientBed": script.ambientBed || "",
      "audio.voiceDirection": script.voiceDirection || "",
      shotsStale: Array.isArray(film.shots) && film.shots.length > 0,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { filmId, words: countWords(script.vo) };
  }
);

/// Re-derive the shot list from the current script. Any still and clip
/// progress is carried across by position, so re-splitting does not wipe the
/// record of what has already been made.
exports.regenerateAllShots = onCall(
  {
    region: REGION, secrets: [geminiApiKey], timeoutSeconds: 540, memory: "512MiB",
  },
  async (request) => {
    await requireAdmin(request);
    const { filmId, keepProgress = true } = request.data || {};
    const { ref, film } = await loadFilm(filmId);

    if (!film.script?.vo) throw new HttpsError("failed-precondition", "This film has no script yet");
    const wonder = await loadSourceWonder(film.source.collection, film.source.id);

    const shots = await generateFilmShots(
      wonder, film.script, film.targetSeconds || 90, { model: MODEL_QUALITY }
    );

    const previous = film.shots || [];
    const merged = shots.map((s, i) => {
      const old = keepProgress ? previous[i] : null;
      if (!old) return s;
      return {
        ...s,
        stillDone: !!old.stillDone,
        clipDone: !!old.clipDone,
        stillUrl: old.stillUrl || "",
        clipUrl: old.clipUrl || "",
        notes: old.notes || "",
      };
    });

    await ref.update({
      shots: merged,
      shotCount: merged.length,
      shotsStale: false,
      "audio.sfx": merged.map((s) => s.audioCue).filter(Boolean),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { filmId, shots: merged.length };
  }
);

const SHOT_BRIEF = {
  imagePrompt: "A still-image generation prompt: one frame, with subject, action, composition, lighting and lens. Written as a scene, never a bare noun phrase. No text or lettering in the image. Do NOT describe overall style, film stock or colour grading — a fixed style sentence is appended automatically.",
  motionPrompt: "A single camera instruction for an image-to-video generator, and nothing else. Slow and small, such as 'Slow push in.' These tools make 5-10 second clips; fast or complex moves fall apart.",
  audioCue: "One specific sound for this shot that could be found in a sound library, such as 'wind over open rock'.",
  caption: "On-screen text for this shot, at most 6 words. Not the narration repeated. An empty string is a valid answer if the shot is better silent.",
};

exports.regenerateShotField = onCall(
  {
    region: REGION, secrets: [geminiApiKey], timeoutSeconds: 300, memory: "512MiB",
  },
  async (request) => {
    await requireAdmin(request);
    const { filmId, shotIndex, field, instruction } = request.data || {};
    if (!REGENERABLE_SHOT_FIELDS.has(field)) {
      throw new HttpsError("invalid-argument", `Cannot regenerate "${field}"`);
    }

    const { ref, film } = await loadFilm(filmId);
    const shots = [...(film.shots || [])];
    const i = Number(shotIndex);
    if (!Number.isInteger(i) || i < 0 || i >= shots.length) {
      throw new HttpsError("invalid-argument", `shotIndex ${shotIndex} is out of range`);
    }
    const shot = shots[i];

    const ai = getAI();
    const prompt = `Rewrite ONE field of one shot in a short narrated film. Everything else about the shot stays as it is.

The film is about: ${film.source?.title}
This is shot ${i + 1} of ${shots.length}, running ${shot.startSeconds}s to ${shot.endSeconds}s.

The narration over this shot:
${shot.vo}

The shot's current values:
- imagePrompt: ${shot.imagePrompt}
- motionPrompt: ${shot.motionPrompt}
- audioCue: ${shot.audioCue}
- caption: ${shot.caption || "(none)"}

Rewrite ONLY "${field}".
Brief: ${SHOT_BRIEF[field]}
${instruction ? `The editor asks specifically: ${instruction}` : ""}
Produce something genuinely different from the current value, not a reshuffle of it.

Output ONLY this JSON:
{ "${field}": string }`;

    const result = await ai.models.generateContent({
      model: MODEL_QUALITY,
      contents: prompt,
      config: { responseMimeType: "application/json", temperature: 0.9 },
    });

    const text = result.text;
    if (!text || !text.trim()) throw new HttpsError("internal", "Empty response from the model");
    const parsed = tolerantJsonParse(text);
    const value = parsed[field];
    if (typeof value !== "string") {
      throw new HttpsError("internal", `Model did not return a ${field}`);
    }

    shots[i] = { ...shot, [field]: value.trim() };
    await ref.update({ shots, updatedAt: FieldValue.serverTimestamp() });

    console.log(`[Film] ${filmId} shot ${i + 1}: regenerated ${field}`);
    return { filmId, shotIndex: i, field, value: value.trim() };
  }
);
