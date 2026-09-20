"use client";

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";

// These are public identifiers compiled into the browser bundle by design.
// No privileged credential ever reaches this app: reads are guarded by
// Firestore rules and every mutation goes through a callable that re-checks
// the admin claim, so the Gemini and Unsplash keys stay in Secret Manager.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// The Cloud Functions are deployed to us-central1; the default region would
// resolve to a different host and every call would 404.
const FUNCTIONS_REGION = "us-central1";

let app: FirebaseApp | undefined;
let authInstance: Auth | undefined;
let dbInstance: Firestore | undefined;
let fnInstance: Functions | undefined;

function getAppInstance(): FirebaseApp {
  if (!config.apiKey || !config.projectId) {
    throw new Error(
      "Firebase config is missing. Copy .env.local.example to .env.local and fill it in."
    );
  }
  if (!app) app = getApps().length ? getApps()[0] : initializeApp(config);
  return app;
}

export function auth(): Auth {
  if (!authInstance) authInstance = getAuth(getAppInstance());
  return authInstance;
}

export function db(): Firestore {
  if (!dbInstance) dbInstance = getFirestore(getAppInstance());
  return dbInstance;
}

export function functions(): Functions {
  if (!fnInstance) fnInstance = getFunctions(getAppInstance(), FUNCTIONS_REGION);
  return fnInstance;
}
