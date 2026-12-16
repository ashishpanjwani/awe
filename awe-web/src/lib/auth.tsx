"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup,
  signOut as fbSignOut, type User,
} from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, Timestamp } from "firebase/firestore";
import { identify, track } from "./analytics";
import { auth, db } from "./firebase";
import { deleteUserState, invalidateUserState } from "./user-state";
import type { AweProfile } from "./types";

interface AuthState {
  user: User | null;
  profile: AweProfile | null;
  /// Premium per users/{uid}, which verifyPlaySubscription writes after a
  /// Play purchase. An expiry in the past reads as lapsed.
  isPremium: boolean;
  /// Whether `isPremium` is the real answer yet. Sign-in resolves before the
  /// users/{uid} doc, and until that lands everyone reads as not premium,
  /// so a premium gate must wait for this rather than for `loading`.
  premiumKnown: boolean;
  loading: boolean;
  /// Resolves true once signed in, false if the reader closed the popup.
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

function googleProvider() {
  const p = new GoogleAuthProvider();
  p.addScope("email");
  p.addScope("profile");
  return p;
}

function toDate(v: unknown): Date | null {
  if (v instanceof Timestamp) return v.toDate();
  if (typeof v === "string" && !Number.isNaN(Date.parse(v))) return new Date(v);
  return null;
}

function profileFrom(user: User, data: Record<string, unknown> | undefined): AweProfile {
  const type = data?.subscriptionType;
  return {
    id: user.uid,
    name: (data?.name as string) || user.displayName || "User",
    email: (data?.email as string) || user.email || "",
    photoUrl: (data?.photoUrl as string) || user.photoURL || null,
    createdAt: toDate(data?.createdAt),
    isPremium: data?.isPremium === true,
    subscriptionType: type === "monthly" || type === "annual" ? type : null,
    subscriptionExpiry: toDate(data?.subscriptionExpiry),
    isOnTrial: data?.isOnTrial === true,
  };
}

/// The same users/{uid} document the app creates on first sign-in, so an
/// account made on the web is indistinguishable from one made on a phone.
async function ensureUserDoc(user: User) {
  const ref = doc(db(), "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  const now = Timestamp.now();
  await setDoc(
    ref,
    {
      id: user.uid,
      name: user.displayName ?? "User",
      email: user.email ?? "",
      photoUrl: user.photoURL ?? null,
      createdAt: now,
      updatedAt: now,
      isPremium: false,
      subscriptionType: null,
      subscriptionExpiry: null,
    },
    { merge: true }
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AweProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [premiumKnown, setPremiumKnown] = useState(false);

  useEffect(() => {
    let unsubProfile: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth(), (u) => {
      unsubProfile?.();
      unsubProfile = undefined;
      invalidateUserState();
      identify(u?.uid ?? null);
      setUser(u);
      setPremiumKnown(false);
      if (!u) {
        setProfile(null);
        setPremiumKnown(true);
        setLoading(false);
        return;
      }
      // Optimistic from the Auth profile; enriched as soon as the doc lands.
      setProfile(profileFrom(u, undefined));
      setLoading(false);
      // Watched, not read once: a subscription bought on a phone unlocks
      // this tab the moment the purchase is verified.
      unsubProfile = onSnapshot(
        doc(db(), "users", u.uid),
        (snap) => {
          setProfile(profileFrom(u, snap.data()));
          setPremiumKnown(true);
        },
        // Unreadable: treat as not premium rather than wait forever.
        () => setPremiumKnown(true)
      );
    });
    return () => {
      unsubProfile?.();
      unsubAuth();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth(), googleProvider());
      track("login", { method: "google" });
      await ensureUserDoc(cred.user).catch((e) => console.warn("[auth] profile write failed", e));
      return true;
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return false;
      throw e;
    }
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(auth());
  }, []);

  /// Permanently deletes the account. Firebase only lets a recent sign-in
  /// delete itself, so a stale session confirms with Google first, before
  /// anything is removed, rather than failing halfway through.
  const deleteAccount = useCallback(async () => {
    const u = auth().currentUser;
    if (!u) return;
    const lastSignIn = Date.parse(u.metadata.lastSignInTime ?? "") || 0;
    if (Date.now() - lastSignIn > 4 * 60 * 1000) {
      await reauthenticateWithPopup(u, googleProvider());
    }
    await deleteUserState().catch((e) => console.warn("[auth] stats delete failed", e));
    // The app's itineraries and quests live under the profile too, and
    // deleting the profile alone would leave them behind. Same list as
    // awe-app's AuthService.
    for (const sub of ["wonder_state", "itineraries", "daily", "completedQuests"]) {
      await getDocs(collection(db(), "users", u.uid, sub))
        .then((snap) => Promise.all(snap.docs.map((d) => deleteDoc(d.ref))))
        .catch((e) => console.warn(`[auth] ${sub} delete failed`, e));
    }
    await deleteDoc(doc(db(), "users", u.uid)).catch((e) => console.warn("[auth] profile delete failed", e));
    await u.delete();
  }, []);

  const isPremium =
    !!profile?.isPremium && !(profile.subscriptionExpiry && profile.subscriptionExpiry.getTime() < Date.now());

  return (
    <Ctx.Provider value={{ user, profile, isPremium, premiumKnown, loading, signInWithGoogle, signOut, deleteAccount }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
