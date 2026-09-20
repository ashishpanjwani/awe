"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading, error, signIn, signOut } = useAuth();

  if (loading) {
    return <Centered><p className="text-stone-500">Checking your access…</p></Centered>;
  }

  if (error) {
    return (
      <Centered>
        <h1 className="mb-2 font-serif text-2xl">Something is misconfigured</h1>
        <p className="max-w-md text-stone-600">{error}</p>
      </Centered>
    );
  }

  if (!user) {
    return (
      <Centered>
        <h1 className="mb-1 font-serif text-3xl text-awe-slate">Awe Admin</h1>
        <p className="mb-6 text-stone-600">Generate, review and publish daily wonders.</p>
        <button onClick={signIn} className="rounded bg-awe-slate px-5 py-2.5 text-white hover:bg-awe-teal">
          Sign in with Google
        </button>
      </Centered>
    );
  }

  if (!isAdmin) {
    return (
      <Centered>
        <h1 className="mb-2 font-serif text-2xl">No admin access</h1>
        <p className="max-w-md text-stone-600">
          You are signed in as <span className="font-mono">{user.email}</span>, but this account does
          not have the admin claim.
        </p>
        <p className="mt-3 max-w-md text-sm text-stone-500">
          Grant it with{" "}
          <code className="rounded bg-stone-200 px-1 py-0.5 font-mono text-xs">
            node scripts/set-admin.js {user.email}
          </code>{" "}
          then sign out and back in so the token refreshes.
        </p>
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

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      {children}
    </div>
  );
}
