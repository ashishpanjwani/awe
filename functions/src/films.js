const { onCall, HttpsError } = require("firebase-functions/v2/https");

const {
  db, FieldValue, geminiApiKey, REGION,
  C_DAILY, C_WONDERS, C_DRAFTS, C_FILMS, FILM, MODEL_QUALITY, getAI,
} = require("./config");
const { tolerantJsonParse, countWords } = require("./util");
const { requireAdmin } = require("./admin");

// Documentary narration sits around 130 words per minute. Slower than
// conversational speech, and the pace this kind of story wants.
const WORDS_PER_MINUTE = 130;

// Runway and Kling produce 5-10 second clips, so a shot that has to hold much
// longer than that becomes a slow push on a still. One shot per ten seconds
// keeps every shot inside what the tools actually generate.
const SECONDS_PER_SHOT = 10;

const MIN_SECONDS = 30;
const MAX_SECONDS = 180;

function shotCountFor(targetSeconds) {
  return Math.max(3, Math.min(20, Math.round(targetSeconds / SECONDS_PER_SHOT)));
}

function wordTargetFor(targetSeconds) {
  return Math.round((targetSeconds / 60) * WORDS_PER_MINUTE);
}

// ── Pass 1: the script ────────────────────────────────────────────────────

async function generateFilmScript(wonder, targetSeconds, opts = {}) {
  const ai = getAI();
  const words = wordTargetFor(targetSeconds);

  const prompt = `You are writing a short narrated film for Instagram Reels and YouTube Shorts, adapting a story from a daily discovery app called Awe. Warm, editorial, unhurried — a well-made documentary in ninety seconds, not a listicle and not a hype reel.

THE SOURCE WONDER
Title: ${wonder.title}
Subtitle: ${wonder.subtitle}
Place: ${wonder.place?.name}, ${wonder.place?.country}
Category: ${wonder.category} | Emotion: ${wonder.emotion}
The one fact worth sharing: ${wonder.curiositySpark}

Story:
${wonder.story}

THE FILM
- Target runtime: ${targetSeconds} seconds.
- Narration length: ${words} words. This is a hard target — within 10% of it. Narration runs at about ${WORDS_PER_MINUTE} words per minute, so a longer script does not fit, it just gets rushed.
- This is a retelling, not a summary and not an expansion. Choose the single strongest thread in the story and follow it. Leave things out.

THE HOOK — the most important sentence you will write
The first three seconds decide whether anyone sees the fourth. Open on a concrete image or a specific claim. A number, a contradiction, a sensory detail.
- Never open with a question the viewer has no reason to care about yet ("Have you ever wondered...").
- Never open with throat-clearing ("In a remote corner of...", "Deep in the heart of...").
- Never open with the place name unless the place name is itself surprising.
The hook must be the first sentence of the narration, not a separate line bolted on.

THE NARRATION
- Present tense. Plain words. Short sentences — this is read aloud, not read.
- No second person, no "imagine", no "picture this".
- Specific over evocative: a date, a measurement, a name beats an adjective every time.
- Do not editorialise at the end. Land on the fact from "the one fact worth sharing" and stop.

THE STYLE BIBLE — one sentence, and it does a lot of work
Every still in this film is generated separately, so without one fixed description of the look they will not feel like the same film. Write ONE sentence that pins down: film stock or rendering quality, colour palette, light quality, and lens character. It must be concrete enough that two different images made from it would sit together in a cut.
Good: "Shot on 35mm Kodak Portra, muted earth tones with deep teal shadows, soft overcast light, shallow depth of field at 50mm."
Bad: "Beautiful cinematic style with amazing lighting."
It must NOT mention this film's specific subject — it is applied to every shot.

Output ONLY this JSON:
{
  "hook": string,
  "vo": string,
  "styleBible": string,
  "endCard": string,
  "postCaption": string,
  "musicMood": string,
  "ambientBed": string,
  "voiceDirection": string
}

- "hook": the opening sentence on its own, repeated verbatim as the first sentence of "vo"
- "vo": the complete narration, ${words} words, in one block of plain prose with no headings, no speaker labels, no timecodes
- "endCard": the closing on-screen text, at most 6 words, inviting a follow without begging
- "postCaption": the caption for the post itself — two or three sentences that work without the video, then 5-8 specific hashtags on a new line
- "musicMood": one line describing the score
- "ambientBed": the continuous background sound for the whole film, one line
- "voiceDirection": one line on how the voice should read it — pace, weight, accent if it matters`;

  const result = await ai.models.generateContent({
    model: opts.model || MODEL_QUALITY,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.85 },
  });

  const text = result.text;
  if (!text || !text.trim()) throw new Error("Empty response while writing the script");

  const s = tolerantJsonParse(text);
  if (!s.vo || !s.vo.trim()) throw new Error("No narration returned");
  return s;
}

// ── Pass 2: the shots ─────────────────────────────────────────────────────

async function generateFilmShots(wonder, script, targetSeconds, opts = {}) {
  const ai = getAI();
  const count = shotCountFor(targetSeconds);

  const prompt = `Break a finished narration into ${count} shots for a ${targetSeconds}-second film, and write the generation prompts for each.

SUBJECT
${wonder.title} — ${wonder.place?.name}, ${wonder.place?.country}

NARRATION (split this, do not rewrite it)
${script.vo}

RULES FOR THE SPLIT
- Exactly ${count} shots, in order.
- Concatenating every "vo" in order must reproduce the narration above word for word. Do not add, drop or reword anything. Split at sentence boundaries.
- Shots should be roughly even in length, but follow the sense of the writing over arithmetic.

IMAGE PROMPT — for a still image generator
- Describe one frame: subject, what it is doing, composition, lighting, lens.
- Write it as a scene, never a bare noun phrase. "Rusted iron gate half-buried in black volcanic sand, low angle, hard afternoon light raking across the texture, 35mm" — not "volcanic beach".
- No text, no words, no letters in the image. No people's faces unless the narration names a person.
- Do NOT describe overall style, film stock, colour grading or mood keywords. A fixed style sentence is appended to every prompt automatically, and repeating it here fights with it.

MOTION PROMPT — for an image-to-video generator
- One camera instruction and nothing else. "Slow push in." "Slow orbit left." "Gentle tilt up." "Almost imperceptible drift right."
- These tools produce 5-10 seconds. Slow and small survives; fast and complex falls apart.
- Never describe the subject again, never describe a cut, never ask for more than one move.

AUDIO CUE — the specific sound for this shot, over the continuous bed
- One line, and it must be findable in a sound library: "wind over open rock", "single distant bell", "boots on wet gravel".

CAPTION — the on-screen text for this shot
- At most 6 words. Not the narration repeated — a fragment that lands on its own.
- Some shots want no caption at all. Use an empty string for those; silence on screen is fine.

Output ONLY this JSON:
{
  "shots": [
    {
      "n": number,
      "vo": string,
      "imagePrompt": string,
      "motionPrompt": string,
      "audioCue": string,
      "caption": string
    }
  ]
}`;

  const result = await ai.models.generateContent({
    model: opts.model || MODEL_QUALITY,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.8 },
  });

  const text = result.text;
  if (!text || !text.trim()) throw new Error("Empty response while breaking the film into shots");

  const parsed = tolerantJsonParse(text);
  const shots = Array.isArray(parsed.shots) ? parsed.shots : [];
  if (!shots.length) throw new Error("No shots returned");

  return withTimecodes(shots, targetSeconds);
}

/// Timecodes are computed here rather than asked for.
///
/// A model asked for timecodes returns ones that overlap, leave gaps, or do
/// not reach the end. These are derived from each shot's share of the
/// narration, so a shot carrying more words gets more screen time, and the
/// result always tiles 0..targetSeconds exactly.
function withTimecodes(shots, targetSeconds) {
  const counts = shots.map((s) => Math.max(1, countWords(s.vo)));
  const total = counts.reduce((a, b) => a + b, 0);

  let elapsed = 0;
  return shots.map((s, i) => {
    const start = elapsed;
    // Last shot always lands exactly on the target, absorbing any rounding.
    const end = i === shots.length - 1
      ? targetSeconds
      : Math.round((elapsed + (counts[i] / total) * targetSeconds) * 10) / 10;
    elapsed = end;

    return {
      n: i + 1,
      startSeconds: start,
      endSeconds: end,
      vo: (s.vo || "").trim(),
      // Stored without the style bible. It is appended when the prompt is
      // displayed, copied or exported, so editing the style updates every
      // shot for free instead of needing a rewrite of all of them.
      imagePrompt: (s.imagePrompt || "").trim(),
      motionPrompt: (s.motionPrompt || "").trim(),
      audioCue: (s.audioCue || "").trim(),
      caption: (s.caption || "").trim(),
      stillDone: false,
      clipDone: false,
      stillUrl: "",
      clipUrl: "",
      notes: "",
    };
  });
}

// ── Loading the source wonder ─────────────────────────────────────────────

const SOURCES = [C_DAILY, C_WONDERS, C_DRAFTS];

async function loadSourceWonder(collection, id) {
  if (!SOURCES.includes(collection)) {
    throw new HttpsError("invalid-argument", `source must be one of ${SOURCES.join(", ")}`);
  }
  const snap = await db.collection(collection).doc(id).get();
  if (!snap.exists) throw new HttpsError("not-found", `${collection}/${id} not found`);

  const w = snap.data();
  if (!w.title || !w.story) {
    throw new HttpsError("failed-precondition", "That wonder has no story to adapt yet");
  }
  return w;
}

// ── The callable ──────────────────────────────────────────────────────────

exports.generateFilm = onCall(
  {
    region: REGION,
    secrets: [geminiApiKey],
    timeoutSeconds: 540,
    memory: "512MiB",
  },
  async (request) => {
    const uid = await requireAdmin(request);
    const { collection = C_DAILY, wonderId, targetSeconds = 90 } = request.data || {};

    if (!wonderId) throw new HttpsError("invalid-argument", "wonderId required");
    const seconds = Math.max(MIN_SECONDS, Math.min(MAX_SECONDS, Math.round(Number(targetSeconds) || 90)));

    const wonder = await loadSourceWonder(collection, wonderId);

    const ref = db.collection(C_FILMS).doc();
    const now = FieldValue.serverTimestamp();
    await ref.set({
      id: ref.id,
      source: {
        collection,
        id: wonderId,
        title: wonder.title,
        dateKey: collection === C_DAILY ? wonderId : null,
      },
      status: FILM.GENERATING,
      targetSeconds: seconds,
      shotCount: shotCountFor(seconds),
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });

    const log = { model: MODEL_QUALITY, wordTarget: wordTargetFor(seconds) };

    try {
      const script = await generateFilmScript(wonder, seconds, { model: MODEL_QUALITY });
      log.scriptWords = countWords(script.vo);

      const shots = await generateFilmShots(wonder, script, seconds, { model: MODEL_QUALITY });
      log.shotWords = shots.reduce((a, s) => a + countWords(s.vo), 0);
      // Worth recording: if the split lost or gained words, the shots no
      // longer say what the script says, and the captions will drift.
      log.splitFaithful = Math.abs(log.shotWords - log.scriptWords) <= 3;

      await ref.set({
        status: FILM.REVIEW,
        hook: script.hook || "",
        styleBible: script.styleBible || "",
        endCard: script.endCard || "",
        postCaption: script.postCaption || "",
        script: {
          vo: script.vo,
          wordCount: log.scriptWords,
          estimatedSeconds: Math.round((log.scriptWords / WORDS_PER_MINUTE) * 60),
        },
        audio: {
          musicMood: script.musicMood || "",
          ambientBed: script.ambientBed || "",
          voiceDirection: script.voiceDirection || "",
          sfx: shots.map((s) => s.audioCue).filter(Boolean),
        },
        shots,
        generationLog: log,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });

      console.log(`[Film] ${ref.id} ready: "${wonder.title}" — ${shots.length} shots, ${log.scriptWords} words`);
      return { filmId: ref.id, shotCount: shots.length, words: log.scriptWords };
    } catch (e) {
      console.error(`[Film] ${ref.id} failed:`, e);
      await ref.set({
        status: FILM.FAILED,
        error: e.message,
        generationLog: log,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      throw new HttpsError("internal", `Film generation failed: ${e.message}`);
    }
  }
);

module.exports.generateFilmScript = generateFilmScript;
module.exports.generateFilmShots = generateFilmShots;
module.exports.withTimecodes = withTimecodes;
module.exports.loadSourceWonder = loadSourceWonder;
module.exports.shotCountFor = shotCountFor;
module.exports.wordTargetFor = wordTargetFor;
module.exports.WORDS_PER_MINUTE = WORDS_PER_MINUTE;
module.exports.MIN_SECONDS = MIN_SECONDS;
module.exports.MAX_SECONDS = MAX_SECONDS;
