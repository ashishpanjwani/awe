const { HttpsError } = require("firebase-functions/v2/https");
const { db, C_ADMINS } = require("./config");

/// Admin identity is a document at `admins/{uid}`, created by hand in the
/// Firebase Console. A Firestore lookup rather than a custom claim, so
/// granting access needs no service account key and no CLI — and access can
/// be revoked instantly, where a claim lingers in an issued token until it
/// expires.
///
/// Every admin callable awaits this. The Firestore rules check the same
/// document for reads; neither is allowed to be the only gate.
async function requireAdmin(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Must be signed in");
  const uid = request.auth.uid;

  const snap = await db.collection(C_ADMINS).doc(uid).get();
  if (!snap.exists) {
    console.warn(`[Admin] Denied ${uid} (${request.auth.token?.email || "no email"})`);
    throw new HttpsError("permission-denied", "Admin access required");
  }
  return uid;
}

module.exports = { requireAdmin };
