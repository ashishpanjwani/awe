"use client";

import { useRouter } from "next/navigation";
import { FEEDBACK_EMAIL } from "@/lib/site";

export type Block = { h: string } | { p: string } | { li: string };

/// Privacy and Terms: the same text the app shows, as a readable page.
export function LegalPage({
  title, effective, blocks, subject,
}: {
  title: string;
  effective: string;
  blocks: Block[];
  subject: string;
}) {
  const router = useRouter();
  const mail = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}`;
  return (
    <main className="min-h-dvh bg-parchment">
      <div className="mx-auto max-w-[720px] px-6 pb-16 pt-6 md:pt-12">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted hover:text-ink"
          >
            ‹ BACK
          </button>
          <a href={mail} className="font-sans text-[14px] font-semibold text-deepcoral hover:underline">
            Email us
          </a>
        </div>
        <h1 className="headline mt-6 text-[46px] md:text-[60px]">{title}</h1>
        <p className="mt-3 font-mono text-[11px] tracking-[0.04em] text-deepcoral">Effective date: {effective}</p>
        <div className="mt-5">
          {blocks.map((b, i) =>
            "h" in b ? (
              <h2 key={i} className="mb-2 mt-[22px] font-serif text-[18px] text-ink md:text-[20px]">{b.h}</h2>
            ) : "p" in b ? (
              <p key={i} className="mb-2.5 font-sans text-[15px] leading-relaxed text-body md:text-[16px]">{b.p}</p>
            ) : (
              <p key={i} className="mb-2 flex gap-2.5 font-sans text-[15px] leading-relaxed text-body md:text-[16px]">
                <span className="mt-[9px] h-[5px] w-[5px] shrink-0 rounded-full bg-[#A08A64]" />
                <span>{b.li}</span>
              </p>
            )
          )}
        </div>
      </div>
    </main>
  );
}
