"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { CloseIcon, CollectionsIcon, HistoryIcon, SearchIcon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { track } from "@/lib/analytics";
import { useAuth } from "@/lib/auth";
import { PLANS, TRIAL_BADGE, planPrice } from "@/lib/premium";
import { PLAY_STORE_URL } from "@/lib/site";

/// Awe Premium paywall (Stitch `awe_paywall`).
/// Web checkout via Razorpay will plug in here once the mobile app is finalized;
/// until then, Google Play subscriptions on the same Google account unlock web live.
function PaywallContent() {
  const router = useRouter();
  const { isPremium } = useAuth();
  const toast = useToast();
  const [plan, setPlan] = useState<"monthly" | "annual">("annual");
  const [showNote, setShowNote] = useState(false);

  const close = () => (window.history.length > 1 ? router.back() : router.push("/"));

  useEffect(() => {
    track("paywall_viewed", { from: "web" });
  }, []);

  useEffect(() => {
    if (isPremium) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPremium]);

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-parchment px-5 py-10 text-ink md:px-10">
      <article
        aria-label="Awe Premium Subscription"
        className="relative flex w-full max-w-[560px] flex-col gap-6 rounded-3xl border border-rule bg-white p-7 md:p-8"
      >
        <header className="flex items-center justify-between gap-4">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-deepcoral">
            AWE PREMIUM
          </span>
          <button
            type="button"
            onClick={close}
            aria-label="Close paywall"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-rule bg-parchment text-ink transition-colors hover:border-ink hover:bg-surface"
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="flex flex-col gap-2">
          <h1 className="font-condensed text-[46px] font-black uppercase leading-[0.88] tracking-[-0.02em] text-ink md:text-[56px]">
            ONE A DAY
            <br />
            NOT ENOUGH?
          </h1>
          <p className="font-serif text-[19px] italic leading-[1.5] text-body md:text-[20px]">
            Read all of Awe, from the very first story.
          </p>
        </div>

        <ul className="divide-y divide-rule border-y border-rule">
          <li className="flex items-center gap-4 py-4">
            <HistoryIcon size={20} className="shrink-0 text-deepcoral" />
            <span className="font-sans text-[15.5px] font-semibold text-ink">
              Every story ever told on Awe
            </span>
          </li>
          <li className="flex items-center gap-4 py-4">
            <CollectionsIcon size={20} className="shrink-0 text-deepcoral" />
            <span className="font-sans text-[15.5px] font-semibold text-ink">
              All the collections
            </span>
          </li>
          <li className="flex items-center gap-4 py-4">
            <SearchIcon size={20} className="shrink-0 text-deepcoral" />
            <span className="font-sans text-[15.5px] font-semibold text-ink">
              Search and filter the whole archive
            </span>
          </li>
        </ul>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Choose a subscription plan">
          {(["monthly", "annual"] as const).map((k) => {
            const selected = plan === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPlan(k)}
                className={`flex flex-col justify-between gap-4 rounded-xl bg-white p-4 text-left transition-colors ${
                  selected ? "border-2 border-ink" : "border border-rule hover:border-ink"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="rounded-full bg-surface px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
                    {TRIAL_BADGE}
                  </span>
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      selected ? "border-ink" : "border-rule"
                    }`}
                    aria-hidden="true"
                  >
                    {selected ? <span className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    {PLANS[k].title}
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="font-condensed text-[36px] font-black tabular-nums leading-[0.88] text-ink">
                      {planPrice(k)}
                    </span>
                    <span className="font-sans text-[15px] text-muted">{PLANS[k].period}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            // No web checkout yet: this counts readers who'd pay on the web.
            track("checkout_started", { plan });
            setShowNote(true);
            toast("Web checkout via Razorpay is coming soon.");
          }}
          className="inline-flex w-full items-center justify-center rounded-full bg-coral px-8 py-4 font-sans text-[15.5px] font-semibold text-ink transition-colors hover:bg-deepcoral hover:text-white"
        >
          Start 7-Day Free Trial
        </button>

        {showNote ? (
          <div className="rounded-2xl border border-rule bg-parchment p-4 text-center">
            <p className="font-sans text-[13.5px] leading-relaxed text-body">
              Web checkout (Razorpay) is coming soon. In the meantime, subscriptions made in the Awe Android app with this Google account unlock web Premium automatically.
            </p>
            <a
              href={PLAY_STORE_URL}
              onClick={() => track("play_store_click", { from: "paywall" })}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block font-sans text-[13.5px] font-semibold text-deepcoral hover:underline"
            >
              Open Awe on Google Play →
            </a>
          </div>
        ) : (
          <p className="text-center font-sans text-[13px] leading-relaxed text-muted">
            Web checkout via Razorpay is coming soon. Google Play subscriptions on this account unlock web automatically.
          </p>
        )}

        <div className="flex justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
          <Link href="/terms" className="hover:text-ink">
            Terms
          </Link>
          <span>·</span>
          <Link href="/privacy" className="hover:text-ink">
            Privacy
          </Link>
        </div>
      </article>
    </main>
  );
}

export default function PaywallPage() {
  return (
    <AuthGate>
      <PaywallContent />
    </AuthGate>
  );
}
