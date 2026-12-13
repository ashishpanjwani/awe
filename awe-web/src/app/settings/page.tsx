"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { TopNav } from "@/components/TopNav";
import { ChevronRightIcon, DocIcon, ShieldIcon, Spinner } from "@/components/icons";
import { useSheets } from "@/components/sheets";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import pkg from "../../../package.json";

const card = "overflow-hidden rounded-[18px] border border-rule bg-white";

function SettingsContent() {
  const router = useRouter();
  const { profile, signOut, deleteAccount } = useAuth();
  const { openSheet } = useSheets();
  const toast = useToast();

  const confirmDelete = async () => {
    const ok = await openSheet<boolean>((close) => (
      <DeleteSheet onConfirm={() => close(true)} onCancel={() => close(false)} />
    ));
    if (!ok) return;
    try {
      await deleteAccount();
      toast("Account deleted");
      router.replace("/");
    } catch (e) {
      console.warn("[settings] delete failed", e);
      toast("Delete failed. Please sign in again and retry.");
    }
  };

  return (
    <div className="min-h-dvh bg-parchment pb-24 text-ink md:pb-16">
      <TopNav active="me" />

      <main className="mx-auto max-w-[560px] px-5 pt-8 md:px-6 md:pt-12">
        <Link
          href="/me"
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-deepcoral"
        >
          ← BACK TO PROFILE
        </Link>

        <h1 className="font-condensed mt-3 text-[46px] font-black uppercase leading-[0.88] text-ink">
          SETTINGS
        </h1>

        <div className={`${card} mt-6`}>
          <Tile href="/terms" icon={<DocIcon />} label="Terms & Conditions" border />
          <Tile href="/privacy" icon={<ShieldIcon />} label="Privacy Policy" />
        </div>

        <div className="mt-14 text-center font-mono text-[11.5px] leading-relaxed text-muted">
          <p>Logged in as</p>
          <p className="text-ink">{profile?.email}</p>
          <p className="mt-1 text-[11px]">Web version {pkg.version}</p>
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.replace("/");
            }}
            className="pill-button bg-coral text-[16px] text-ink hover:bg-deepcoral hover:text-white"
          >
            Log Out
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            className="mx-auto mt-3 block px-3 py-2 font-sans text-[15px] font-semibold text-deepcoral hover:underline"
          >
            Delete account
          </button>
        </div>
      </main>
    </div>
  );
}

function Tile({
  href,
  icon,
  label,
  border = false,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  border?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-4 px-[18px] py-5 text-ink transition hover:bg-parchment/60 ${
        border ? "border-b border-rule" : ""
      }`}
    >
      {icon}
      <span className="flex-1 font-sans text-[16px] font-semibold">{label}</span>
      <ChevronRightIcon size={24} className="text-muted" />
    </Link>
  );
}

function DeleteSheet({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="px-7 pb-8 pt-5 md:pt-7">
      <h2 className="font-serif text-[22px] text-ink">Delete Account</h2>
      <p className="mt-3 font-sans text-[15px] leading-normal text-body">
        This will permanently delete your account. This action cannot be undone.
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-4 py-2 font-sans text-[15px] text-secondary hover:bg-black/5"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            setBusy(true);
            onConfirm();
          }}
          className="flex items-center gap-2 rounded-full px-4 py-2 font-sans text-[15px] font-semibold text-[#E53935] hover:bg-[#E53935]/10"
        >
          {busy ? <Spinner size={16} /> : null}
          Delete
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AuthGate>
      <SettingsContent />
    </AuthGate>
  );
}
