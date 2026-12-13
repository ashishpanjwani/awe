"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { StorySkeleton } from "@/components/Skeletons";
import { StoryReader } from "@/components/StoryReader";
import { TopNav } from "@/components/TopNav";
import { Spinner } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import type { Wonder, WonderCollection } from "@/lib/types";
import { getCollectionWonder, getCollections } from "@/lib/wonders";

function CollectionWonderContent({ id }: { id: string }) {
  const { user, isPremium, loading: authLoading } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const collectionHint = search.get("collection");

  const [wonder, setWonder] = useState<Wonder | null>(null);
  const [collection, setCollection] = useState<WonderCollection | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!user || authLoading) return;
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
  }, [user, authLoading, isPremium, id, collectionHint, router]);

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
                ? { label: collection.title, href: `/collections/${collection.id}` }
                : { label: "All Collections", href: "/unearth#collections" }
            }
          />
        )}
      </main>
    </div>
  );
}

export default function CollectionWonderRoute() {
  const params = useParams<{ id: string }>();
  return (
    <AuthGate>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-parchment text-ink/60">
            <Spinner size={26} />
          </div>
        }
      >
        <CollectionWonderContent id={params.id} />
      </Suspense>
    </AuthGate>
  );
}
