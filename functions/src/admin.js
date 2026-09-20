const { HttpsError } = require("firebase-functions/v2/https");

/// Every admin callable re-checks the claim server-side rather than trusting
/// the Firestore rules alone — the rules guard reads, this guards writes, and
/// neither should be the only thing standing between a signed-in stranger and
/// the publish button.
function requireAdmin(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Must be signed in");
  if (request.auth.token?.admin !== true) {
    throw new HttpsError("permission-denied", "Admin access required");
  }
  return request.auth.uid;
}

module.exports = { requireAdmin };
