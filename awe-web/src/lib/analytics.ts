"use client";

import { getAnalytics, isSupported, logEvent, setUserId, type Analytics } from "firebase/analytics";
import { firebaseApp } from "./firebase";

// Google Analytics through Firebase, the same property the phone app reports
// to, so web and app readers land in one set of reports. Page views need no
// code: GA's enhanced measurement counts client-side navigations too.
// Event names match the app's (awe-app/lib/services/analytics_service.dart).
//
// The SDK fetches the measurement ID from the Firebase app ID, so no extra
// env var is needed. Every call is fire-and-forget: analytics must never
// break a page.

let analytics: Promise<Analytics | null> | undefined;

function instance(): Promise<Analytics | null> {
  analytics ??= isSupported()
    .then((ok) => (ok ? getAnalytics(firebaseApp()) : null))
    .catch(() => null);
  return analytics;
}

export function track(name: string, params?: Record<string, string | number | boolean>) {
  instance().then((a) => a && logEvent(a, name, params));
}

export function identify(uid: string | null) {
  instance().then((a) => a && setUserId(a, uid));
}
