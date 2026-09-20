const { onCall } = require("firebase-functions/v2/https");

const { db, FieldValue, geminiApiKey, unsplashKey } = require("./config");
const { pickTitleFormat, pickCategory, pickEmotion, titleToId } = require("./util");
const { generateCollectionWonder, factCheck } = require("./generation");
const {
  getEmbedding, cosineDist, SEMANTIC_THRESHOLD,
  findSemanticConflict, findConflict, findConflictInWonders,
  getAllTitles, getCollectionWonderTitles,
} = require("./dedupe");
const { fetchUnsplashImage } = require("./images");

// ── Callable: Backfill embeddings for existing wonders ────────────────────

exports.backfillEmbeddings = onCall(
  {
    secrets: [geminiApiKey],
    timeoutSeconds: 540,
    memory: "512MiB",
    region: "us-central1",
  },
  async () => {
    let count = 0;
    for (const collName of ["daily_wonders", "wonders"]) {
      const snap = await db.collection(collName).where("status", "==", "ready").get();
      for (const doc of snap.docs) {
        if (doc.data().embedding) continue;
        const d = doc.data();
        const text = `${d.title}. ${d.subtitle}. ${d.curiositySpark}. ${(d.tags || []).join(", ")}`;
        try {
          const emb = await getEmbedding(text);
          await doc.ref.update({ embedding: FieldValue.vector(emb) });
          count++;
          console.log(`[Backfill] ${collName}/${doc.id}: embedded`);
        } catch (e) {
          console.error(`[Backfill] ${collName}/${doc.id} failed:`, e.message, e.stack);
        }
      }
    }
    console.log(`[Backfill] Done. Total embedded: ${count}`);
    return { backfilled: count };
  }
);

// ── Callable: Generate Collection Wonders ─────────────────────────────────

exports.generateCollectionWonders = onCall(
  {
    secrets: [geminiApiKey, unsplashKey],
    timeoutSeconds: 540,
    memory: "512MiB",
    region: "us-central1",
  },
  async (request) => {
    const countPerCollection = request.data?.count ?? 3;

    // Gather all titles to avoid (daily + existing collection wonders)
    const [dailyTitles, collectionTitles] = await Promise.all([
      getAllTitles(),
      getCollectionWonderTitles(),
    ]);
    // Running set updated as we add each new wonder during this run
    const usedTitles = new Set([...dailyTitles, ...collectionTitles]);

    const collectionsSnap = await db.collection("collections").get();
    const summary = [];
    const runEmbeddings = []; // in-memory check — catches same-run duplicates before Firestore indexes them

    for (const collectionDoc of collectionsSnap.docs) {
      const col = collectionDoc.data();
      const colId = collectionDoc.id;
      const colTitle = col.title || colId;
      const colDescription = col.description || "";

      console.log(`[CollGen] Processing collection: ${colTitle}`);
      const newIds = [];

      for (let i = 0; i < countPerCollection; i++) {
        let wonder = null;
        let embedding = null;
        let avoidHint = null;

        let accepted = false;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            wonder = await generateCollectionWonder(
              colTitle,
              colDescription,
              [...usedTitles],
              avoidHint,
              pickTitleFormat(),
              pickCategory(),
              pickEmotion()
            );
          } catch (e) {
            console.warn(`[CollGen] Generation error attempt ${attempt}:`, e.message);
            break;
          }

          embedding = await getEmbedding(
            `${wonder.title}. ${wonder.subtitle}. ${wonder.curiositySpark}. ${(wonder.tags || []).join(", ")}`
          );

          // In-memory check against wonders generated earlier in this same run
          // (Firestore indexing delay means findNearest won't find them yet)
          let inRunConflict = null;
          for (const prev of runEmbeddings) {
            const dist = cosineDist(embedding, prev.embedding);
            if (dist < SEMANTIC_THRESHOLD) {
              inRunConflict = `too similar to "${prev.title}" (distance ${dist.toFixed(3)}) — use a completely different metaphor and title structure, not just a different location`;
              break;
            }
          }

          // Semantic check (Firestore) + structural check + in-memory check
          const conflict =
            inRunConflict ||
            (await findSemanticConflict(wonder, embedding)) ||
            (await findConflict(wonder)) ||
            (await findConflictInWonders(wonder));

          if (conflict) {
            console.log(`[CollGen] Conflict attempt ${attempt}: ${conflict}`);
            avoidHint = conflict;
            continue;
          }
          // Passed duplicate check — verify the core claim is real
          const factResult = await factCheck(wonder);
          if (factResult._shouldReject) {
            console.log(`[CollGen] FactCheck rejected on attempt ${attempt}: ${factResult._rejectionHint}`);
            avoidHint = `"${wonder.title}" was rejected — ${factResult._rejectionHint}`;
            continue;
          }
          wonder = factResult;
          accepted = true;
          break;
        }

        if (!wonder || !accepted) {
          console.warn(`[CollGen] Skipping wonder after 3 failed attempts`);
          continue;
        }

        // Fetch image
        const image = await fetchUnsplashImage(wonder.imageSearchQuery || "");
        if (image) {
          wonder.imageUrl = image.url;
          wonder.imageAttribution = image.attribution;
        }

        const wonderRef = db.collection("wonders").doc(titleToId(wonder.title, wonder.place?.name));
        wonder.id = wonderRef.id;
        wonder.status = "ready";
        wonder.collectionId = colId;
        wonder.createdAt = new Date().toISOString();
        wonder.updatedAt = FieldValue.serverTimestamp();
        if (embedding) wonder.embedding = FieldValue.vector(embedding);
        delete wonder.imageSearchQuery;

        await wonderRef.set(wonder);
        newIds.push(wonderRef.id);
        usedTitles.add(wonder.title);
        if (embedding) runEmbeddings.push({ title: wonder.title, embedding });
        console.log(`[CollGen] Added wonder: ${wonder.title}`);
      }

      if (newIds.length > 0) {
        await collectionDoc.ref.update({
          wonderIds: FieldValue.arrayUnion(...newIds),
        });
      }

      summary.push({ collection: colTitle, added: newIds.length });
    }

    console.log(`[CollGen] Done:`, JSON.stringify(summary));
    return { success: true, summary };
  }
);
