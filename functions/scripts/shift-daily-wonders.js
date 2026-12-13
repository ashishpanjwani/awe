// One-off: move every daily wonder forward so the last one lands 30 days
// later, closing the holes in the run on the way (so the result is one
// unbroken run of days ending on last + 30).
//
//   node scripts/shift-daily-wonders.js            # dry run, writes nothing
//   node scripts/shift-daily-wonders.js --apply    # backup, then write
//   node scripts/shift-daily-wonders.js --keep-gaps  # plain +30 shift instead
//
// Needs Application Default Credentials, e.g.
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
//
// Daily wonders are keyed by date, so moving one means a new document. Every
// place that stores a daily wonder id is rewritten alongside:
//   daily_wonders/{id}             doc id, `id`, relatedWonderIds
//   users/*/wonder_state/*         savedWonderIds, engagedWonderIds, keptWonderDetails keys
//   wonder_films                   source.id, source.dateKey (daily sources only)
//   wonder_drafts                  publishedTo

const fs = require("fs");
const path = require("path");
const { initializeApp, applicationDefault, refreshToken } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const SHIFT_DAYS = 30;
const EXPECTED_GAPS = ["2026-06-24", "2026-10-31"];

const APPLY = process.argv.includes("--apply");
const KEEP_GAPS = process.argv.includes("--keep-gaps");

initializeApp({ credential: applicationDefault(), projectId: "flow-2538d" });
const db = getFirestore();

const isDayKey = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
function addDays(key, n) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/// Batched writes, flushed every 400 ops to stay under the 500 limit.
function makeWriter() {
  let batch = db.batch();
  let ops = 0;
  let total = 0;
  return {
    async add(fn) {
      fn(batch);
      ops++; total++;
      if (ops >= 400) { await batch.commit(); batch = db.batch(); ops = 0; }
    },
    async flush() { if (ops) await batch.commit(); return total; },
  };
}

/// Vectors read back from Firestore must be re-wrapped before writing.
function rewrap(data) {
  const emb = data.embedding;
  if (emb && typeof emb.toArray === "function") data.embedding = FieldValue.vector(emb.toArray());
  return data;
}

function toJsonSafe(data) {
  return JSON.parse(JSON.stringify(data, (k, v) => {
    if (v && typeof v.toArray === "function") return { __vector: v.toArray() };
    if (v && typeof v.toDate === "function") return { __timestamp: v.toDate().toISOString() };
    return v;
  }));
}

(async () => {
  // ── Read and plan ───────────────────────────────────────────────────────
  const snap = await db.collection("daily_wonders").get();
  const docs = snap.docs.filter((d) => isDayKey(d.id)).sort((a, b) => a.id.localeCompare(b.id));
  const strays = snap.docs.filter((d) => !isDayKey(d.id)).map((d) => d.id);
  if (!docs.length) throw new Error("No daily wonders found");

  const first = docs[0].id;
  const last = docs[docs.length - 1].id;
  const present = new Set(docs.map((d) => d.id));
  const gaps = [];
  for (let c = first; c <= last; c = addDays(c, 1)) if (!present.has(c)) gaps.push(c);

  console.log(`daily_wonders: ${docs.length} docs, ${first} → ${last}`);
  console.log(`gaps: ${gaps.join(", ") || "none"}`);
  if (strays.length) console.log(`non-date ids (left alone): ${strays.join(", ")}`);
  const unexpected = gaps.filter((g) => !EXPECTED_GAPS.includes(g));
  const missing = EXPECTED_GAPS.filter((g) => !gaps.includes(g));
  if (unexpected.length || missing.length) {
    console.log(`\n⚠ gaps differ from the expected ${EXPECTED_GAPS.join(", ")}` +
      (unexpected.length ? ` — unexpected: ${unexpected.join(", ")}` : "") +
      (missing.length ? ` — not actually missing: ${missing.join(", ")}` : ""));
  }

  // Assign from the end backwards so the last wonder lands exactly on last + 30.
  const newLast = addDays(last, SHIFT_DAYS);
  const mapping = new Map();
  docs.forEach((d, i) => {
    const target = KEEP_GAPS
      ? addDays(d.id, SHIFT_DAYS)
      : addDays(newLast, -(docs.length - 1 - i));
    mapping.set(d.id, target);
  });
  const remap = (id) => mapping.get(id) ?? id;

  // Print the mapping compressed into runs that share the same offset.
  console.log(`\nmode: ${KEEP_GAPS ? "plain +30 shift (gaps move too)" : "close gaps, end on last + 30"}`);
  console.log(`new range: ${mapping.get(first)} → ${newLast}\n`);
  let runStart = null; let runOffset = null; let prev = null;
  const offsetOf = (id) => Math.round((new Date(mapping.get(id)) - new Date(id)) / 86400000);
  const printRun = () => console.log(`  ${runStart}..${prev}  →  ${mapping.get(runStart)}..${mapping.get(prev)}  (+${runOffset}d)`);
  for (const d of docs) {
    const off = offsetOf(d.id);
    if (off !== runOffset) { if (runStart) printRun(); runStart = d.id; runOffset = off; }
    prev = d.id;
  }
  printRun();

  // Wonders must not hold subcollections we would silently lose.
  for (const d of docs) {
    const subs = await d.ref.listCollections();
    if (subs.length) throw new Error(`${d.id} has subcollections (${subs.map((s) => s.id).join(", ")}) — not handled`);
  }

  // Any other field that echoes the doc id would go stale.
  const echoes = new Set();
  for (const d of docs) for (const [k, v] of Object.entries(d.data())) if (k !== "id" && v === d.id) echoes.add(k);
  if (echoes.size) console.log(`\n⚠ fields that also hold the date (not rewritten): ${[...echoes].join(", ")}`);

  const states = await db.collectionGroup("wonder_state").get();
  const films = await db.collection("wonder_films").get();
  const drafts = await db.collection("wonder_drafts").where("publishedTo", "!=", null).get();

  const stateUpdates = [];
  for (const s of states.docs) {
    const d = s.data();
    const upd = {};
    if (Array.isArray(d.savedWonderIds)) upd.savedWonderIds = d.savedWonderIds.map(remap);
    if (Array.isArray(d.engagedWonderIds)) upd.engagedWonderIds = d.engagedWonderIds.map(remap);
    if (d.keptWonderDetails && typeof d.keptWonderDetails === "object") {
      upd.keptWonderDetails = Object.fromEntries(Object.entries(d.keptWonderDetails).map(([k, v]) => [remap(k), v]));
    }
    const changed = Object.keys(upd).some((k) => JSON.stringify(upd[k]) !== JSON.stringify(d[k]));
    if (changed) stateUpdates.push({ ref: s.ref, upd });
  }
  const filmUpdates = films.docs.filter((f) => f.get("source.collection") === "daily_wonders" && mapping.has(f.get("source.id")));
  const draftUpdates = drafts.docs.filter((r) => mapping.has(r.get("publishedTo")));

  const toDelete = docs.map((d) => d.id).filter((id) => ![...mapping.values()].includes(id));
  console.log(`\nwill write ${docs.length} wonders, delete ${toDelete.length} vacated dates (${toDelete[0] ?? "-"}..${toDelete[toDelete.length - 1] ?? "-"})`);
  console.log(`will update ${stateUpdates.length}/${states.size} user wonder_state docs, ${filmUpdates.length} films, ${draftUpdates.length} drafts`);

  if (!APPLY) { console.log("\nDry run — nothing written. Re-run with --apply."); return; }

  // ── Backup ──────────────────────────────────────────────────────────────
  // Outside functions/, which `firebase deploy` uploads wholesale.
  const backupPath = path.join(require("os").homedir(), `daily_wonders-backup-${Date.now()}.json`);
  fs.writeFileSync(backupPath, JSON.stringify({
    mapping: Object.fromEntries(mapping),
    daily_wonders: Object.fromEntries(docs.map((d) => [d.id, toJsonSafe(d.data())])),
    wonder_state: Object.fromEntries(states.docs.map((s) => [s.ref.path, toJsonSafe(s.data())])),
  }, null, 1));
  console.log(`\nbackup: ${backupPath}`);

  // ── Write ───────────────────────────────────────────────────────────────
  // Everything is already in memory, so overwriting a date that another
  // wonder is moving out of is safe. Deletes go last.
  const w = makeWriter();
  for (const d of docs) {
    const target = mapping.get(d.id);
    const data = rewrap(d.data());
    data.id = target;
    if (Array.isArray(data.relatedWonderIds)) data.relatedWonderIds = data.relatedWonderIds.map(remap);
    await w.add((b) => b.set(db.collection("daily_wonders").doc(target), data));
  }
  for (const { ref, upd } of stateUpdates) await w.add((b) => b.update(ref, upd));
  for (const f of filmUpdates) {
    const target = mapping.get(f.get("source.id"));
    await w.add((b) => b.update(f.ref, { "source.id": target, "source.dateKey": target }));
  }
  for (const r of draftUpdates) await w.add((b) => b.update(r.ref, { publishedTo: mapping.get(r.get("publishedTo")) }));
  for (const id of toDelete) await w.add((b) => b.delete(db.collection("daily_wonders").doc(id)));

  const total = await w.flush();
  console.log(`done: ${total} writes. Last wonder is now ${newLast}.`);
})().catch((e) => { console.error(e); process.exit(1); });
