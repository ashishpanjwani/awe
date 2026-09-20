"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider, signInWithPopup, signOut as fbSignOut,
  onIdTokenChanged, type User,
} from "firebase/auth";
import { auth } from "./firebase";

interface AuthState {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      // onIdTokenChanged rather than onAuthStateChanged: the admin claim
      // arrives on a token refresh, so this picks up a newly granted claim
      // without the user having to reload the page.
      unsub = onIdTokenChanged(auth(), async (u) => {
        setUser(u);
        if (u) {
          const token = await u.getIdTokenResult();
          setIsAdmin(token.claims.admin === true);
        } else {
          setIsAdmin(false);
        }
        setLoading(false);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
    return () => unsub?.();
  }, []);

  const signIn = async () => {
    setError(null);
    try {
      await signInWithPopup(auth(), new GoogleAuthProvider());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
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
