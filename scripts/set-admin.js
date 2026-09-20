#!/usr/bin/env node
//
// Grants or revokes the `admin: true` custom claim that gates awe-admin.
//
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json \
//     node scripts/set-admin.js you@example.com
//   ... --revoke      to take it away
//   ... --list        to show who currently has it
//
// The claim reaches the browser on the user's next token refresh; they may
// need to sign out and back in once.

const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "flow-2538d";

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error("GOOGLE_APPLICATION_CREDENTIALS is not set.");
  console.error("Download a service account key from Firebase Console -> Project settings");
  console.error("-> Service accounts, then point this variable at the JSON file.");
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
const auth = getAuth();

async function list() {
  const admins = [];
  let pageToken;
  do {
    const res = await auth.listUsers(1000, pageToken);
    for (const u of res.users) {
      if (u.customClaims?.admin === true) admins.push(`${u.email || "(no email)"}  ${u.uid}`);
    }
    pageToken = res.pageToken;
  } while (pageToken);

  if (!admins.length) console.log("No users currently have admin.");
  else console.log(`Admins (${admins.length}):\n  ` + admins.join("\n  "));
}

async function setClaim(email, value) {
  const user = await auth.getUserByEmail(email);
  // Merge rather than replace: other claims on this user must survive.
  const claims = { ...(user.customClaims || {}) };
  if (value) claims.admin = true;
  else delete claims.admin;

  await auth.setCustomUserClaims(user.uid, claims);
  console.log(`${value ? "Granted" : "Revoked"} admin for ${email} (${user.uid}).`);
  console.log("They must refresh their ID token — signing out and back in is the surest way.");
}

(async () => {
  const args = process.argv.slice(2);
  try {
    if (args.includes("--list")) return await list();

    const email = args.find((a) => !a.startsWith("--"));
    if (!email) {
      console.error("Usage: node scripts/set-admin.js <email> [--revoke]");
      console.error("       node scripts/set-admin.js --list");
      process.exit(1);
    }
    await setClaim(email, !args.includes("--revoke"));
  } catch (e) {
    console.error("Failed:", e.message);
    process.exit(1);
  }
})();
