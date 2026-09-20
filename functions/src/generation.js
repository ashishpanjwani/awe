const { getAI, MODEL_FAST, MODEL_QUALITY } = require("./config");
const { pickTitleFormat, pickCategory, pickEmotion, tolerantJsonParse } = require("./util");

// ── Wonder generation ─────────────────────────────────────────────────────

async function generateWonder(collectionTitles, dateKey, avoidHint = null, titleFormat = pickTitleFormat(), category = pickCategory(), emotion = pickEmotion(), opts = {}) {
  const ai = getAI();

  const avoidTopics = collectionTitles.length ? collectionTitles.join(", ") : "None";
  const hintLine = avoidHint
    ? `- CRITICAL: Do NOT write about ${avoidHint}. This subject was just generated. Choose something in a completely different country and subject.`
    : "";

  const prompt = `System: You are a world-class travel storyteller. Generate ONE extraordinary daily wonder about the world. Write like a storyteller, not a guidebook. Surprise the reader with something they have never heard of.

Rules:
- The category MUST be '${category}' — write a wonder that genuinely fits this category
- The emotion MUST be '${emotion}' — the story must evoke this specific feeling, not just default to wonder
- Avoid these topics (reserved for premium collections): ${avoidTopics}
${hintLine}
- The wonder MUST be tied to a specific real place on Earth (provide accurate lat/lon)
- CRITICAL: The phenomenon, discovery, or story MUST be real and independently documented by credible sources. Do NOT invent legends, myths, ghost stories, or unverifiable narratives. If you cannot cite a real source for the core claim, choose a different wonder.
- LENGTH IS A HARD LIMIT: the story must be 250-300 words. Never exceed 300 words. Count them. A tight 260-word story is always better than a padded 400-word one — cut background, cut throat-clearing, cut any sentence that does not carry a fact or an image.
- CRITICAL: Break the story into 3-5 short paragraphs separated by \\n\\n. Each paragraph should be 2-4 sentences. Never write one giant block of text. The first paragraph should hook the reader immediately.
- Include sensory details, historical context, and a sense of wonder
- The "curiositySpark" should be the ONE fact that makes someone want to share this
- Tags should be 3-5 specific keywords (not generic like "travel" or "beautiful")
- "imageSearchQuery": a 3-6 word search query optimized for finding a beautiful, relevant landscape photo on Unsplash. Be specific (e.g., "Lalibela rock hewn church Ethiopia" not just "Lalibela"). For traditions/people/sounds, describe the visual scene rather than the abstract concept.

TITLE — you MUST use Format ${titleFormat} below. No other format is acceptable.
  A) The actual name of the place or phenomenon as locals call it (e.g., "Kawah Ijen", "The Door to Hell", "Blood Falls")
  B) A short, punchy phrase — 2-4 words maximum, no "The [Adjective] [Noun] of" construction (e.g., "Salt and Fire", "One Hundred Years of Ice", "The Last Muezzin")
  C) A specific number or measurement that reframes everything (e.g., "432 Hertz", "Forty Thousand Years", "Seventeen Seconds")
  D) A question or provocation (e.g., "Why Does This Lake Sing?", "Who Built This Road?")
  E) A person's name or a direct quote (e.g., "Salim Ali's Birds", "They Call It the Weeping Wall")
  F) A place name + unexpected juxtaposition (e.g., "Tokyo's Last Rice Farmer", "Mumbai Keeps One Field")
Your title MUST follow Format ${titleFormat}. Never use "The [Adjective/Participle] [Noun] of [Abstract/Place]".

SUBTITLE — one sentence that earns its place. Must NOT start with "Where" or "When". Options:
  - A surprising fact or statistic ("The trees here are older than writing")
  - A sensory hook ("The sand booms like distant thunder")
  - A contradiction ("A desert. But it floods every year.")
  - A specific detail that raises a question ("Locals avoid it after dark — and geologists now understand why")
  - The local name with a translation ("The Inuit call it Siku. The ice that thinks.")

The emotion field MUST be '${emotion}'.

Output ONLY this JSON:
{
  "category": string,
  "emotion": string,
  "title": string,
  "subtitle": string,
  "story": string,
  "curiositySpark": string,
  "place": {
    "name": string,
    "country": string,
    "region": string,
    "lat": number,
    "lon": number
  },
  "tags": [string],
  "imageSearchQuery": string
}`;

  const result = await ai.models.generateContent({
    model: opts.model || MODEL_FAST,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.85 },
  });

  const text = result.text;
  if (!text || !text.trim()) throw new Error("Empty response from Gemini");

  const json = tolerantJsonParse(text);
  if (dateKey) json.id = dateKey;
  json.createdAt = new Date().toISOString();
  return json;
}

// ── Fact-check with Google Search grounding ───────────────────────────────

// Returns the wonder (with corrections applied) or wonder with _shouldReject=true.
async function factCheck(wonder, opts = {}) {
  try {
    const ai = getAI();

    const prompt = `You are a rigorous fact-checker for a wonder-of-the-world app. Use Google Search to verify this wonder.

Title: ${wonder.title}
Story: ${wonder.story}
Curiosity Spark: ${wonder.curiositySpark}

Step 1 — CORE CLAIM (most important):
Search for the central phenomenon described. Is it independently documented by credible sources (scientific papers, reputable news, museum records, historical archives)?
- A real location with an AI-invented legend = FABRICATED. Reject it.
- A phenomenon that cannot be found in any credible source = FABRICATED. Reject it.
- If search returns nothing supporting the core claim, set shouldReject=true.

Step 2 — ACCURACY (only if core claim is real):
- Are people mentioned still alive / in the role described? Use past tense if uncertain.
- Are claims like "last living", "only remaining", "still exists" still accurate?
- Are key dates, statistics, or historical facts correct?

Output ONLY this JSON (no markdown):
{
  "coreClaimVerifiable": boolean,
  "shouldReject": boolean,
  "rejectionHint": string,
  "story": string,
  "curiositySpark": string,
  "corrections": string
}

- "shouldReject": true if the core phenomenon is fabricated or unverifiable
- "rejectionHint": if shouldReject=true, one sentence on what was wrong and what to avoid
- "story"/"curiositySpark": corrected text, or unchanged if accurate
- "corrections": "none" or brief description of what was fixed`;

    const result = await ai.models.generateContent({
      model: opts.model || MODEL_FAST,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.1,
      },
    });

    const text = result.text;
    if (!text || !text.trim()) return wonder;

    const checked = tolerantJsonParse(text);
    console.log(`[FactCheck] coreClaimVerifiable: ${checked.coreClaimVerifiable}, shouldReject: ${checked.shouldReject}, corrections: ${checked.corrections || "none"}`);

    if (checked.shouldReject) {
      return { ...wonder, _shouldReject: true, _rejectionHint: checked.rejectionHint || "core phenomenon is unverifiable" };
    }

    if (checked.corrections && checked.corrections.toLowerCase() !== "none") {
      if (checked.story) wonder.story = checked.story;
      if (checked.curiositySpark) wonder.curiositySpark = checked.curiositySpark;
    }
  } catch (e) {
    console.warn(`[FactCheck] Non-fatal error:`, e.message);
  }
  return wonder;
}

// ── Collection wonder generation ──────────────────────────────────────────

async function generateCollectionWonder(collectionTitle, collectionDescription, avoidTitles, avoidHint = null, titleFormat = pickTitleFormat(), category = pickCategory(), emotion = pickEmotion(), opts = {}) {
  const ai = getAI();
  const avoidLine = avoidTitles.length ? avoidTitles.join("; ") : "None";
  const hintLine = avoidHint
    ? `- CRITICAL: Your last attempt was REJECTED because it was ${avoidHint}. You MUST change the METAPHOR and TITLE STRUCTURE entirely — do not just swap the location. If the rejected title used a word like "Veins", "Caves", "Lake" etc., avoid that word completely. Pick a different category of wonder altogether.`
    : "";

  const prompt = `System: You are a world-class travel storyteller creating premium content for the curated collection "${collectionTitle}".

Collection theme: ${collectionDescription}

Generate ONE extraordinary wonder that fits this collection's theme perfectly. Write like a storyteller, not a guidebook. This is premium content — go deeper than a surface-level story.

Rules:
- The wonder MUST perfectly match the collection theme: "${collectionTitle}"
- The category MUST be '${category}' — write a wonder that genuinely fits this category
- The emotion MUST be '${emotion}' — the story must evoke this specific feeling, not just default to wonder
- Do NOT repeat or closely paraphrase any of these existing stories: ${avoidLine}
${hintLine}
- The wonder MUST be tied to a specific real place on Earth (provide accurate lat/lon)
- CRITICAL: The phenomenon, discovery, or story MUST be real and independently documented. Do NOT invent legends, myths, or unverifiable narratives.
- Story should be 600-900 words, narrative voice, richly evocative and specific
- CRITICAL: Break the story into 4-6 short paragraphs separated by \\n\\n. Never write one giant block.
- Include deep sensory details, historical context, and a profound sense of wonder
- The "curiositySpark" should be the ONE fact that makes someone want to share this
- Tags should be 3-5 specific keywords (not generic like "travel" or "beautiful")
- "imageSearchQuery": a 3-6 word search query optimized for Unsplash

TITLE — you MUST use Format ${titleFormat} below. No other format is acceptable.
  A) The actual name of the place or phenomenon as locals call it (e.g., "Kawah Ijen", "Blood Falls", "The Door to Hell")
  B) A short punchy phrase — 2-4 words, no "The [Adjective] [Noun] of" construction (e.g., "Salt and Fire", "The Last Muezzin", "One Hundred Years of Ice")
  C) A specific number or measurement (e.g., "432 Hertz", "Forty Thousand Years", "Seventeen Seconds")
  D) A question or provocation (e.g., "Why Does This Lake Sing?", "Who Built This Road?")
  E) A person's name or direct quote (e.g., "Salim Ali's Birds", "They Call It the Weeping Wall")
  F) A place + unexpected juxtaposition (e.g., "Tokyo's Last Rice Farmer", "Mumbai Keeps One Field")
Your title MUST follow Format ${titleFormat}. Never use "The [Adjective/Participle] [Noun] of [Abstract/Place]".

SUBTITLE — one sentence that earns its place. Must NOT start with "Where" or "When". Options:
  - A surprising fact or statistic ("The trees here are older than writing")
  - A sensory hook ("The sand booms like distant thunder")
  - A contradiction ("A desert. But it floods every year.")
  - A specific detail that raises a question ("Locals avoid it after dark — and geologists now understand why")
  - The local name with a translation ("The Inuit call it Siku. The ice that thinks.")

The emotion field MUST be '${emotion}'.

Output ONLY this JSON:
{
  "category": string,
  "emotion": string,
  "title": string,
  "subtitle": string,
  "story": string,
  "curiositySpark": string,
  "place": {
    "name": string,
    "country": string,
    "region": string,
    "lat": number,
    "lon": number
  },
  "tags": [string],
  "imageSearchQuery": string
}`;

  const result = await ai.models.generateContent({
    model: opts.model || MODEL_FAST,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.9 },
  });

  const text = result.text;
  if (!text || !text.trim()) throw new Error("Empty response from Gemini");
  return tolerantJsonParse(text);
}

// ── Editorial critique ────────────────────────────────────────────────────

/// The gate the original pipeline never had. Duplication and factual checks
/// both pass a wonder that is simply dull, which is how mediocre stories
/// reached readers. This scores the writing itself and hands back concrete
/// reasons, which serve two purposes: a low score triggers a regeneration
/// with the critique as an avoid-hint, and the reasons are stored on the
/// draft so a human reviewer knows where to look.
const CRITIC_THRESHOLD = 7;

async function critiqueWonder(wonder, opts = {}) {
  try {
    const ai = getAI();

    const prompt = `You are a demanding editor for a daily wonder app. Readers are curious, well-read adults. Judge this wonder honestly — most submissions are mediocre and should score 5-6.

Title: ${wonder.title}
Subtitle: ${wonder.subtitle}
Category: ${wonder.category} | Emotion: ${wonder.emotion}
Curiosity Spark: ${wonder.curiositySpark}
Story:
${wonder.story}

Use Google Search to check how widely known this subject is.

Score 1-10 on each:
- "novelty": would a well-read person already know this? Machu Picchu, the Northern Lights, the Great Barrier Reef = 1-2. Genuinely obscure but verifiable = 9-10.
- "specificity": does it use concrete names, numbers, dates and sensory detail, or vague filler like "ancient times" and "locals say"?
- "craft": does the first paragraph hook? Is it 3-5 real paragraphs, not one block? Is it within the 300-word limit — anything longer is padded and should score 4 or below on this axis? Does it avoid travel-brochure cliche ("nestled", "hidden gem", "steeped in history")?
- "titleQuality": is the title specific and surprising, and does it avoid "The [Adjective] [Noun] of [Place]"?

Output ONLY this JSON (no markdown):
{
  "novelty": number,
  "specificity": number,
  "craft": number,
  "titleQuality": number,
  "overall": number,
  "weakest": string,
  "reasons": string
}

- "overall": your holistic score, not necessarily the mean
- "weakest": which single axis drags it down most
- "reasons": two sentences max, concrete and actionable — what a rewrite should fix`;

    const result = await ai.models.generateContent({
      model: opts.model || MODEL_QUALITY,
      contents: prompt,
      config: { tools: [{ googleSearch: {} }], temperature: 0.1 },
    });

    const text = result.text;
    if (!text || !text.trim()) return null;

    const c = tolerantJsonParse(text);
    console.log(`[Critique] overall=${c.overall} novelty=${c.novelty} specificity=${c.specificity} craft=${c.craft} weakest=${c.weakest}`);
    return {
      novelty: Number(c.novelty) || 0,
      specificity: Number(c.specificity) || 0,
      craft: Number(c.craft) || 0,
      titleQuality: Number(c.titleQuality) || 0,
      overall: Number(c.overall) || 0,
      weakest: c.weakest || "",
      reasons: c.reasons || "",
    };
  } catch (e) {
    // Never fatal: a critique we couldn't obtain must not block generation.
    console.warn("[Critique] Non-fatal error:", e.message);
    return null;
  }
}

module.exports = {
  generateWonder, generateCollectionWonder, factCheck,
  critiqueWonder, CRITIC_THRESHOLD,
};

// ── Length enforcement ────────────────────────────────────────────────────

/// Cut an over-long story down to the limit.
///
/// Asking the model to rewrite the whole wonder would waste a generation
/// attempt on a story that is otherwise fine, and attempts are scarce once
/// the archive is large. This edits only the prose, and only downward.
async function tightenStory(wonder, maxWords, opts = {}) {
  const ai = getAI();

  const prompt = `Cut this story to ${maxWords} words or fewer. It is currently too long.

Rules:
- Preserve every verifiable fact, name, number and date. Losing information is a failure.
- Preserve the voice and the opening hook.
- Cut background the reader does not need, throat-clearing, restatement, and any sentence that carries neither a fact nor an image.
- Keep 3-5 paragraphs separated by \\n\\n.
- Do not add anything new.

Story:
${wonder.story}

Output ONLY this JSON:
{ "story": string }`;

  const result = await ai.models.generateContent({
    model: opts.model || MODEL_QUALITY,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.3 },
  });

  const text = result.text;
  if (!text || !text.trim()) throw new Error("Empty response while tightening");
  const parsed = tolerantJsonParse(text);
  if (!parsed.story || !parsed.story.trim()) throw new Error("No story returned while tightening");
  return parsed.story;
}

module.exports.tightenStory = tightenStory;
