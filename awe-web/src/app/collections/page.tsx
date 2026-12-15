"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function CollectionsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/unearth#collections");
  }, [router]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-parchment px-6 text-center">
      <Link href="/unearth#collections" className="font-sans text-[15px] font-semibold text-deepcoral hover:underline">
        Go to Collections →
      </Link>
    </main>
  );
}
