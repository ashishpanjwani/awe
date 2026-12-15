"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { StorySkeleton } from "@/components/Skeletons";
import { StoryReader } from "@/components/StoryReader";
import { TopNav } from "@/components/TopNav";
import { Spinner } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import type { Wonder, WonderCollection } from "@/lib/types";
import { getCollectionWonder, getCollections } from "@/lib/wonders";

function CollectionWonderContent() {
  const { user, isPremium, premiumKnown, loading: authLoading } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const id = search.get("id")?.trim() ?? "";
  const collectionHint = search.get("collection");

  const [wonder, setWonder] = useState<Wonder | null>(null);
  const [collection, setCollection] = useState<WonderCollection | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    // Waits for premium to be known: deciding on the early guess would send
    // a premium reader opening a locked collection's story to the paywall.
    if (!user || authLoading || !premiumKnown) return;
    setWonder(null);
    setCollection(null);
    setMissing(false);
    if (!id) {
      setMissing(true);
      return;
    }
    let live = true;
    Promise.all([getCollectionWonder(id), getCollections()])
      .then(([w, cols]) => {
        if (!live) return;
        if (!w) {
          setMissing(true);
          return;
        }
        const parent =
          (collectionHint ? cols.find((c) => c.id === collectionHint) : undefined) ??
          cols.find((c) => c.wonderIds.includes(id)) ??
          null;
        if (parent && !parent.isFree && !isPremium) {
          router.replace("/paywall");
          return;
        }
        setCollection(parent);
        setWonder(w);
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
    };
  }, [user, authLoading, premiumKnown, isPremium, id, collectionHint, router]);

  return (
    <div className="min-h-dvh bg-parchment">
      <TopNav active="unearth" />
      <main>
        {missing ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
            <h1 className="font-condensed text-[42px] font-black uppercase text-ink">
              Story not found
            </h1>
            <Link href="/unearth" className="font-sans text-[15px] font-semibold text-deepcoral hover:underline">
              Back to Unearth →
            </Link>
          </div>
        ) : !wonder ? (
          <StorySkeleton />
        ) : (
          <StoryReader
            wonder={wonder}
            source="collection"
            back={
              collection
                ? { label: collection.title, href: `/collection?id=${encodeURIComponent(collection.id)}` }
                : { label: "All Collections", href: "/unearth#collections" }
            }
          />
        )}
      </main>
    </div>
  );
}

export default function CollectionWonderRoute() {
  return (
    <AuthGate>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-parchment text-ink/60">
            <Spinner size={26} />
          </div>
        }
      >
        <CollectionWonderContent />
      </Suspense>
    </AuthGate>
  );
}
