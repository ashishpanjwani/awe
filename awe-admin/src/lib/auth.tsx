"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  signInWithEmailAndPassword, signOut as fbSignOut, onAuthStateChanged, type User,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";

interface AuthState {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

/// Friendlier than Firebase's raw codes, which say things like
/// "auth/invalid-credential" in a red box and leave you guessing.
function readableAuthError(code: string, fallback: string): string {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "That email and password don't match an account.";
    case "auth/invalid-email":
      return "That doesn't look like an email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a minute and try again.";
    case "auth/network-request-failed":
      return "Couldn't reach Firebase. Check your connection.";
    case "auth/operation-not-allowed":
      return "Email/password sign-in is disabled for this project. Enable it in Firebase Console → Authentication → Sign-in method.";
    default:
      return fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsubAdmin: (() => void) | undefined;
    let unsubAuth: (() => void) | undefined;

    try {
      unsubAuth = onAuthStateChanged(auth(), (u) => {
        setUser(u);
        unsubAdmin?.();
        unsubAdmin = undefined;

        if (!u) { setIsAdmin(false); setLoading(false); return; }

        // Watched rather than read once: adding the admins document in the
        // Console flips this app open immediately, with no sign-out dance —
        // and removing it locks the session out just as fast.
        unsubAdmin = onSnapshot(
          doc(db(), "admins", u.uid),
          (snap) => { setIsAdmin(snap.exists()); setLoading(false); },
          () => { setIsAdmin(false); setLoading(false); }
        );
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }

    return () => { unsubAdmin?.(); unsubAuth?.(); };
  }, []);

  const signIn = async (email: string, password: string) => {
    setError(null);
    try {
      await signInWithEmailAndPassword(auth(), email.trim(), password);
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setError(readableAuthError(err.code || "", err.message || "Sign-in failed."));
      throw e;
    }
  };

  const signOut = async () => { await fbSignOut(auth()); };

  return (
    <Ctx.Provider value={{ user, isAdmin, loading, error, signIn, signOut }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
