"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { SignInView } from "./SignInView";
import { Spinner } from "./icons";

/// Protects every app route: Awe has no guest mode, so signed-out visitors
/// receive SignInView without exposing story content.
export function AuthGate({
  children,
  dark = false,
}: {
  children: ReactNode;
  dark?: boolean;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        className={`flex min-h-dvh items-center justify-center ${
          dark ? "bg-night text-parchment" : "bg-parchment text-ink/60"
        }`}
      >
        <Spinner size={26} />
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  return <>{children}</>;
}
