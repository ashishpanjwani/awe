"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading, error, signOut } = useAuth();

  if (loading) {
    return <Centered><p className="text-stone-500">Checking your access…</p></Centered>;
  }

  if (error && !user) return <SignIn />;
  if (!user) return <SignIn />;

  if (!isAdmin) {
    return (
      <Centered>
        <h1 className="mb-2 font-serif text-2xl">No admin access</h1>
        <p className="max-w-md text-stone-600">
          Signed in as <span className="font-mono">{user.email}</span>, but there is no
          admin record for this account.
        </p>
        <div className="mt-4 max-w-md rounded border border-stone-200 bg-white p-4 text-left text-sm text-stone-600">
          <p className="mb-2 font-medium text-stone-800">To grant access</p>
          <p>
            In the Firebase Console, create a document in the{" "}
            <code className="rounded bg-stone-100 px-1 font-mono text-xs">admins</code> collection
            with this exact document ID:
          </p>
          <p className="my-2 break-all rounded bg-stone-100 px-2 py-1.5 font-mono text-xs">
            {user.uid}
          </p>
          <p className="text-stone-500">
            Any field will do — <code className="font-mono text-xs">email</code> is useful for
            knowing whose it is. This page unlocks the moment the document exists; no need to
            sign in again.
          </p>
        </div>
        <button onClick={signOut} className="mt-6 text-sm text-awe-teal underline">Sign out</button>
      </Centered>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <Link href="/" className="font-serif text-lg text-awe-slate">Awe Admin</Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/" className="text-stone-600 hover:text-awe-teal">Runway</Link>
            <Link href="/publish" className="text-stone-600 hover:text-awe-teal">Publish</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-stone-500">
            <span className="font-mono text-xs">{user.email}</span>
            <button onClick={signOut} className="text-awe-teal underline">Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}

function SignIn() {
  const { signIn, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await signIn(email, password); }
    catch { /* surfaced through the shared error state */ }
    finally { setBusy(false); }
  };

  return (
    <Centered>
      <h1 className="mb-1 font-serif text-3xl text-awe-slate">Awe Admin</h1>
      <p className="mb-6 text-stone-600">Generate, review and publish daily wonders.</p>

      <form onSubmit={submit} className="w-full max-w-sm space-y-3 text-left">
        <div>
          <label htmlFor="email" className="mb-1 block font-mono text-xs uppercase tracking-wide text-stone-500">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm focus:border-awe-teal focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block font-mono text-xs uppercase tracking-wide text-stone-500">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm focus:border-awe-teal focus:outline-none"
          />
        </div>

        {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={busy || !email || !password}
          className="w-full rounded bg-awe-slate px-5 py-2.5 text-white transition hover:bg-awe-teal disabled:opacity-40"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 max-w-sm text-xs text-stone-500">
        Accounts are created in Firebase Console → Authentication → Users. There is no sign-up
        here by design: this app has exactly as many users as you give it.
      </p>
    </Centered>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      {children}
    </div>
  );
}
