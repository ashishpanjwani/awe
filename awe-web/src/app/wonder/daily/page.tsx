"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { StorySkeleton } from "@/components/Skeletons";
import { StoryReader } from "@/components/StoryReader";
import { TopNav, type NavSection } from "@/components/TopNav";
import { Spinner } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { localDayKey } from "@/lib/days";
import type { Wonder } from "@/lib/types";
import { getDailyWonder } from "@/lib/wonders";

function DailyWonderContent() {
  const { user } = useAuth();
  const search = useSearchParams();
  const id = search.get("id")?.trim() ?? "";
  const from = search.get("from");
  const [wonder, setWonder] = useState<Wonder | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!user) return;
    setWonder(null);
    setMissing(false);
    if (!id || id > localDayKey()) {
      setMissing(true);
      return;
    }
    let live = true;
    getDailyWonder(id)
      .then((w) => {
        if (!live) return;
        if (!w) setMissing(true);
        else setWonder(w);
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
    };
  }, [user, id]);

  const isToday = id === localDayKey();

  const activeNav: NavSection =
    from === "atlas" ? "atlas" : from === "archive" ? "unearth" : isToday ? "awe" : "unearth";

  const back =
    from === "atlas"
      ? { label: "Atlas", href: "/atlas" }
      : from === "archive"
        ? { label: "The Archive", href: "/wonder/past" }
        : isToday
          ? undefined
          : { label: "Wonder Trail", href: "/unearth" };

  return (
    <div className="min-h-dvh bg-parchment">
      <TopNav active={activeNav} />
      <main>
        {missing ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
            <h1 className="font-condensed text-[42px] font-black uppercase text-ink">
              Not here yet
            </h1>
            <p className="font-sans text-[15px] text-muted">
              This wonder hasn&apos;t arrived yet, or never existed.
            </p>
            <Link href="/" className="font-sans text-[15px] font-semibold text-deepcoral hover:underline">
              Go to today&apos;s wonder →
            </Link>
          </div>
        ) : !wonder ? (
          <StorySkeleton />
        ) : (
          <StoryReader wonder={wonder} source="daily" isToday={isToday} back={back} />
        )}
      </main>
    </div>
  );
}

export default function DailyWonderRoute() {
  return (
    <AuthGate>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-parchment text-ink/60">
            <Spinner size={26} />
          </div>
        }
      >
        <DailyWonderContent />
      </Suspense>
    </AuthGate>
  );
}
