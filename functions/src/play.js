const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { google } = require("googleapis");

const { db, Timestamp } = require("./config");

// ── Verify Play subscription & write accurate dates to Firestore ──────────

exports.verifyPlaySubscription = onCall(
  {},
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Must be signed in");
    }
    const uid = request.auth.uid;
    const { productId, purchaseToken } = request.data;

    if (!productId || !purchaseToken) {
      throw new HttpsError("invalid-argument", "productId and purchaseToken required");
    }

    console.log(`[PlayVerify] uid=${uid}, productId=${productId}`);

    // Uses Application Default Credentials — no JSON key needed.
    // The Cloud Functions runtime service account must be granted
    // Android Publisher API access in Play Console → Setup → API access.
    const auth = new google.auth.GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/androidpublisher"],
    });

    const publisher = google.androidpublisher({ version: "v3", auth });

    let sub;
    try {
      const res = await publisher.purchases.subscriptions.get({
        packageName: "com.feelsgood.awe",
        subscriptionId: productId,
        token: purchaseToken,
      });
      sub = res.data;
    } catch (e) {
      console.error("[PlayVerify] Play API error:", e.message);
      throw new HttpsError("internal", "Failed to fetch subscription from Play");
    }

    const expiryMs = parseInt(sub.expiryTimeMillis, 10);
    const paymentState = sub.paymentState ?? 1;
    const isInTrial = paymentState === 2;
    const type = productId === "awe_premium_annual" ? "annual" : "monthly";

    console.log(`[PlayVerify] expiryMs=${expiryMs}, paymentState=${paymentState}, isInTrial=${isInTrial}, type=${type}`);

    await db.collection("users").doc(uid).set({
      isPremium: true,
      subscriptionType: type,
      purchaseToken,
      subscriptionExpiry: Timestamp.fromMillis(expiryMs),
      isOnTrial: isInTrial,
    }, { merge: true });

    console.log(`[PlayVerify] Firestore updated — uid=${uid}`);

    return { expiryTimeMillis: expiryMs, isInTrial, subscriptionType: type };
  }
);
