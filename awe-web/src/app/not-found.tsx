import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-parchment px-6 text-center">
      <p className="headline text-[46px]">Not here</p>
      <p className="font-sans text-secondary">This wonder hasn&apos;t arrived yet, or never existed.</p>
      <Link href="/" className="font-sans text-[15px] font-semibold text-deepcoral">
        Go to today&apos;s wonder
      </Link>
    </main>
  );
}
