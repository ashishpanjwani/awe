"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function legacyRedirectTarget(pathname: string, search: string): string | null {
  const clean = pathname.replace(/\/+$/, "");
  const query = new URLSearchParams(search);
  const daily = clean.match(/^\/wonder\/daily\/([^/]+)$/);
  if (daily) {
    query.set("id", decodeURIComponent(daily[1]));
    return `/wonder/daily?${query.toString()}`;
  }
  const read = clean.match(/^\/wonder\/read\/([^/]+)$/);
  if (read) {
    query.set("id", decodeURIComponent(read[1]));
    return `/wonder/read?${query.toString()}`;
  }
  const col = clean.match(/^\/collections\/([^/]+)$/);
  if (col) {
    query.set("id", decodeURIComponent(col[1]));
    return `/collection?${query.toString()}`;
  }
  return null;
}

export default function NotFound() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const target = legacyRedirectTarget(window.location.pathname, window.location.search);
    if (target) {
      router.replace(target);
      return;
    }
    setChecking(false);
  }, [router]);

  if (checking) return <main className="min-h-dvh bg-parchment" />;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-parchment px-6 text-center">
      <h1 className="font-condensed text-[46px] font-black uppercase text-ink">Not here</h1>
      <p className="font-sans text-[15px] text-muted">This wonder hasn&apos;t arrived yet, or never existed.</p>
      <Link href="/" className="font-sans text-[15px] font-semibold text-deepcoral hover:underline">
        Go to today&apos;s wonder →
      </Link>
    </main>
  );
}
