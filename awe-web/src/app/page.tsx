"use client";

import { useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { StorySkeleton } from "@/components/Skeletons";
import { StoryReader } from "@/components/StoryReader";
import { TopNav } from "@/components/TopNav";
import { useAuth } from "@/lib/auth";
import type { Wonder } from "@/lib/types";
import { getTodayWonder } from "@/lib/wonders";

function TodayView() {
  const { user } = useAuth();
  const [wonder, setWonder] = useState<Wonder | null>(null);
  const [error, setError] = useState(false);

  const load = (refresh = false) => {
    setError(false);
    getTodayWonder({ refresh })
      .then(setWonder)
      .catch(() => setError(true));
  };

  useEffect(() => {
    if (!user) return;
    load(false);
  }, [user]);

  return (
    <div className="min-h-dvh bg-parchment">
      <TopNav active="awe" />
      <main>
        {error ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="font-serif text-[22px] text-ink">Couldn&apos;t load today&apos;s wonder.</p>
            <button
              type="button"
              onClick={() => load(true)}
              className="rounded-full bg-coral px-6 py-2.5 font-sans text-[15px] font-semibold text-ink hover:bg-deepcoral hover:text-white"
            >
              Try again
            </button>
          </div>
        ) : !wonder ? (
          <StorySkeleton />
        ) : (
          <StoryReader wonder={wonder} source="daily" isToday />
        )}
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <AuthGate>
      <TodayView />
    </AuthGate>
  );
}
