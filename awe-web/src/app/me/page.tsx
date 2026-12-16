"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { TopNav } from "@/components/TopNav";
import { ChevronRightIcon, CollectionsIcon, HistoryIcon, SearchIcon } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import {
  CATEGORIES, EMOTIONS, FEELINGS, FEELING_CLAUSES, categoryLabel, categoryPlural,
  emotionClause, emotionLabel, toCategory, toEmotion,
} from "@/lib/categories";
import { longDate, monthYear } from "@/lib/days";
import { PLANS, TRIAL_BADGE, manageSubscriptionUrl, planPrice } from "@/lib/premium";
import { FEEDBACK_EMAIL } from "@/lib/site";
import { EMPTY_USER_STATE, type WonderUserState } from "@/lib/types";
import { getUserState, subscribeUserState } from "@/lib/user-state";

function topEntry(counts: Record<string, number>, order: readonly string[]): [string, number] | null {
  const entries = Object.entries(counts);
  if (!entries.length) return null;
  entries.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    const ia = order.indexOf(a[0]);
    const ib = order.indexOf(b[0]);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
  return entries[0];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return parts[0]?.[0]?.toUpperCase() || "A";
}

function MeContent() {
  const { user, profile, isPremium } = useAuth();
  const [state, setState] = useState<WonderUserState>(EMPTY_USER_STATE);
  const [plan, setPlan] = useState<"monthly" | "annual">("annual");

  useEffect(() => {
    if (!user) return;
    getUserState().then(setState);
    return subscribeUserState(setState);
  }, [user]);

  const rawName = (profile?.name ?? "").trim();
  const firstName = rawName ? rawName.split(/\s+/)[0] : (profile?.email ?? "Reader").split("@")[0];
  const joinDate = profile?.createdAt ? monthYear(profile.createdAt) : null;

  const topCategory = useMemo(() => topEntry(state.categoryCounts, CATEGORIES), [state.categoryCounts]);
  const topEmotion = useMemo(() => topEntry(state.emotionCounts, EMOTIONS), [state.emotionCounts]);
  const topFeeling = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const d of Object.values(state.keptWonderDetails)) {
      if (d.feeling) tally[d.feeling] = (tally[d.feeling] ?? 0) + 1;
    }
    return topEntry(tally, FEELINGS);
  }, [state.keptWonderDetails]);

  const totalEngaged = Math.max(state.engagedWonderIds.length, state.savedWonderIds.length);
  const feedbackHref = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent("Feedback — Awe")}`;

  return (
    <div className="min-h-dvh bg-parchment pb-24 text-ink md:pb-16">
      <TopNav active="me" />

      <main className="mx-auto flex w-full max-w-[1120px] animate-fadeUp flex-col gap-12 px-5 py-10 md:px-10 md:py-12">
        {/* 1. TOP PROFILE HEADER */}
        <section
          aria-label="Reader Profile Header"
          className="flex flex-col justify-between gap-6 border-b border-rule pb-8 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-5">
            <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink font-condensed text-[32px] font-black uppercase text-parchment">
              {profile?.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              ) : (
                <span>{initialsFor(firstName)}</span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-3">
                <h1 className="font-condensed text-[42px] font-black uppercase leading-[0.88] text-ink lg:text-[60px]">
                  {firstName}
                </h1>
                {isPremium ? (
                  <span className="inline-flex items-center rounded-full border border-gold bg-gold/15 px-3 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
                    PRO
                  </span>
                ) : null}
              </div>
              {joinDate ? (
                <p className="font-sans text-[15px] text-muted">Reading since {joinDate}</p>
              ) : null}
            </div>
          </div>
        </section>

        {/* 2. 2-COLUMN PROFILE SPREAD */}
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[60fr_40fr]">
          {/* Left Column (60%) */}
          <div className="flex flex-col gap-10">
            {/* WHAT AWE HAS NOTICED */}
            {topCategory ? (
              <section aria-label="Reading Patterns" className="flex flex-col gap-6">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-deepcoral">
                  WHAT AWE HAS NOTICED
                </span>

                <p className="font-serif text-[25px] font-semibold leading-[1.38] tracking-[-0.01em] text-ink md:text-[28px]">
                  You keep{" "}
                  <span className="underline decoration-coral decoration-[3px] underline-offset-[5px]">
                    {categoryPlural(topCategory[0])}
                  </span>{" "}
                  more than anything else
                  {topEmotion ? (
                    <>
                      , {emotionClause(topEmotion[0]).prefix}
                      <span className="underline decoration-coral decoration-[3px] underline-offset-[5px]">
                        {emotionClause(topEmotion[0]).highlight}
                      </span>
                      {emotionClause(topEmotion[0]).suffix}
                    </>
                  ) : null}
                  .
                  {topFeeling && FEELING_CLAUSES[topFeeling[0]] ? (
                    <>
                      {" "}
                      {FEELING_CLAUSES[topFeeling[0]].prefix}
                      <span className="underline decoration-coral decoration-[3px] underline-offset-[5px]">
                        {FEELING_CLAUSES[topFeeling[0]].highlight}
                      </span>
                      {FEELING_CLAUSES[topFeeling[0]].suffix}
                    </>
                  ) : null}
                </p>

                <dl className="divide-y divide-rule border-y border-rule">
                  <div className="grid grid-cols-3 items-baseline gap-4 py-3.5">
                    <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                      MOST KEPT
                    </dt>
                    <dd className="font-serif text-[18px] text-ink">
                      {categoryLabel(toCategory(topCategory[0]))}
                    </dd>
                    <dd className="text-right font-mono text-[11px] uppercase tabular-nums tracking-[0.1em] text-muted">
                      {topCategory[1]} of {totalEngaged}
                    </dd>
                  </div>
                  {topEmotion ? (
                    <div className="grid grid-cols-3 items-baseline gap-4 py-3.5">
                      <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                        USUAL MOOD
                      </dt>
                      <dd className="font-serif text-[18px] text-ink">
                        {emotionLabel(toEmotion(topEmotion[0]))}
                      </dd>
                      <dd className="text-right font-mono text-[11px] uppercase tabular-nums tracking-[0.1em] text-muted">
                        {topEmotion[1]} of {totalEngaged}
                      </dd>
                    </div>
                  ) : null}
                  {topFeeling ? (
                    <div className="grid grid-cols-3 items-baseline gap-4 py-3.5">
                      <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                        YOU SAID
                      </dt>
                      <dd className="font-serif text-[18px] text-ink">{topFeeling[0]}</dd>
                      <dd className="text-right font-mono text-[11px] uppercase tabular-nums tracking-[0.1em] text-muted">
                        {topFeeling[1]} {topFeeling[1] === 1 ? "time" : "times"}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            ) : (
              <section aria-label="Reading Patterns" className="rounded-2xl border border-rule bg-white p-7">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-deepcoral">
                  WHAT AWE HAS NOTICED
                </span>
                <p className="mt-3 font-serif text-[22px] leading-[1.4] text-ink">
                  Nothing kept yet.
                </p>
                <p className="mt-2 font-sans text-[15px] leading-relaxed text-muted">
                  When a story stays with you, tap Keep it to pin it to your Atlas and reveal what draws your curiosity.
                </p>
                <Link
                  href="/"
                  className="mt-4 inline-block font-sans text-[14.5px] font-semibold text-deepcoral hover:underline"
                >
                  Read today&apos;s wonder →
                </Link>
              </section>
            )}

            {/* Quick links matching awe-app ProfileScreen */}
            <section aria-label="Account links" className="divide-y divide-rule border-y border-rule">
              <Link
                href="/settings"
                className="flex items-center justify-between py-4 font-sans text-[16px] font-semibold text-ink transition-colors hover:text-deepcoral"
              >
                <span>Settings</span>
                <ChevronRightIcon size={20} className="text-muted" />
              </Link>
              <a
                href={feedbackHref}
                className="flex items-center justify-between py-4 font-sans text-[16px] font-semibold text-ink transition-colors hover:text-deepcoral"
              >
                <span>Send feedback</span>
                <ChevronRightIcon size={20} className="text-muted" />
              </a>
            </section>
          </div>

          {/* Right Column (40%) — Membership Card */}
          <aside aria-label="Membership" className="lg:sticky lg:top-8">
            {isPremium ? (
              <article className="flex flex-col gap-5 rounded-[20px] border border-gold/40 bg-white p-7">
                <header className="flex items-center justify-between gap-2 border-b border-rule pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
                      AWE PREMIUM · ACTIVE
                    </span>
                  </div>
                  <span className="rounded-full border border-gold bg-gold/15 px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink">
                    PRO
                  </span>
                </header>

                <div className="flex flex-col gap-1.5">
                  <h2 className="font-condensed text-[32px] font-black uppercase leading-[0.9] text-ink">
                    {profile?.subscriptionType === "annual" ? "ANNUAL MEMBER" : "MONTHLY MEMBER"}
                  </h2>
                  <p className="font-sans text-[15px] text-muted">
                    Every curated collection, the full Wonder Trail archive, and your personal Atlas are unlocked.
                  </p>
                </div>

                <dl className="divide-y divide-rule border-y border-rule">
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">PLAN</dt>
                    <dd className="font-sans text-[14.5px] font-semibold text-ink">
                      {profile?.subscriptionType === "annual"
                        ? `Annual (${planPrice("annual")} ${PLANS.annual.period})`
                        : `Monthly (${planPrice("monthly")} ${PLANS.monthly.period})`}
                    </dd>
                  </div>
                  {profile?.subscriptionExpiry ? (
                    <div className="flex items-baseline justify-between gap-4 py-3">
                      <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                        {profile.isOnTrial ? "TRIAL ENDS" : "RENEWS"}
                      </dt>
                      <dd className="font-sans text-[14.5px] font-semibold tabular-nums text-ink">
                        {longDate(profile.subscriptionExpiry)}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <a
                  href={manageSubscriptionUrl(profile?.subscriptionType ?? null)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center rounded-full border border-ink bg-white px-6 py-2.5 font-sans text-[14.5px] font-semibold text-ink transition-colors hover:bg-ink hover:text-parchment"
                >
                  Manage subscription
                </a>
              </article>
            ) : (
              <article className="flex flex-col gap-5 rounded-[20px] border border-rule bg-white p-7">
                <header className="flex flex-col gap-1">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-deepcoral">
                    AWE PREMIUM
                  </span>
                  <h2 className="font-condensed text-[34px] font-black uppercase leading-[0.88] text-ink">
                    ONE A DAY NOT ENOUGH?
                  </h2>
                  <p className="mt-1 font-serif text-[16px] italic text-muted">
                    Read all of Awe, from the very first story.
                  </p>
                </header>

                <ul className="divide-y divide-rule border-y border-rule">
                  <li className="flex items-center gap-3 py-3 font-sans text-[14.5px] font-semibold text-ink">
                    <HistoryIcon size={18} className="shrink-0 text-deepcoral" />
                    <span>Every story ever told on Awe</span>
                  </li>
                  <li className="flex items-center gap-3 py-3 font-sans text-[14.5px] font-semibold text-ink">
                    <CollectionsIcon size={18} className="shrink-0 text-deepcoral" />
                    <span>All the collections</span>
                  </li>
                  <li className="flex items-center gap-3 py-3 font-sans text-[14.5px] font-semibold text-ink">
                    <SearchIcon size={18} className="shrink-0 text-deepcoral" />
                    <span>Search and filter the whole archive</span>
                  </li>
                </ul>

                <div className="grid grid-cols-2 gap-2.5">
                  {(["monthly", "annual"] as const).map((k) => {
                    const selected = plan === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setPlan(k)}
                        className={`flex flex-col gap-1.5 rounded-xl p-3.5 text-left transition-colors ${
                          selected
                            ? "border-2 border-ink bg-parchment/50"
                            : "border border-rule bg-white hover:border-ink"
                        }`}
                      >
                        <span className="self-start rounded-full bg-surface px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink">
                          {TRIAL_BADGE}
                        </span>
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
                          {PLANS[k].title}
                        </span>
                        <span className="font-condensed text-[28px] font-black leading-none text-ink">
                          {planPrice(k)}
                          <span className="font-sans text-[13px] font-normal text-muted">
                            {" "}
                            {PLANS[k].period}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Link
                  href="/paywall"
                  className="inline-flex w-full items-center justify-center rounded-full bg-coral px-6 py-3 font-sans text-[15px] font-semibold text-ink transition-colors hover:bg-deepcoral hover:text-white"
                >
                  Upgrade to Premium
                </Link>
              </article>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function MePage() {
  return (
    <AuthGate>
      <MeContent />
    </AuthGate>
  );
}
