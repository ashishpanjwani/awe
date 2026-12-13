"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { SignInView } from "@/components/SignInView";
import { Spinner } from "@/components/icons";

export default function StartPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  if (loading || user) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-parchment text-ink/60">
        <Spinner size={26} />
      </main>
    );
  }

  return <SignInView />;
}
