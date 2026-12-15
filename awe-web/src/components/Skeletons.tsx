export function StorySkeleton() {
  return (
    <div className="mx-auto max-w-[1280px] animate-pulse px-5 pb-16 pt-6 md:px-10 md:pt-8">
      <div className="grid grid-cols-1 overflow-hidden rounded border border-rule lg:grid-cols-[58fr_42fr]">
        <div className="min-h-[340px] bg-surface sm:min-h-[420px] lg:min-h-[540px]" />
        <div className="flex flex-col justify-between gap-10 bg-ink/10 p-7 md:p-10 lg:p-12">
          <div className="flex flex-col gap-4">
            <div className="h-3 w-32 rounded bg-ink/15" />
            <div className="h-12 w-4/5 rounded bg-ink/15" />
            <div className="h-12 w-3/5 rounded bg-ink/15" />
            <div className="mt-2 h-5 w-full rounded bg-ink/10" />
            <div className="h-5 w-2/3 rounded bg-ink/10" />
          </div>
          <div className="h-4 w-48 rounded bg-ink/15" />
        </div>
      </div>

      <div className="mx-auto mt-12 grid max-w-[1160px] grid-cols-1 gap-10 lg:grid-cols-[minmax(0,65ch)_320px] lg:gap-12">
        <div className="flex flex-col gap-4">
          <div className="h-5 w-full rounded bg-surface" />
          <div className="h-5 w-11/12 rounded bg-surface" />
          <div className="h-5 w-full rounded bg-surface" />
          <div className="h-5 w-4/5 rounded bg-surface" />
        </div>
        <div className="h-40 rounded-2xl bg-surface" />
      </div>
    </div>
  );
}

export function TrailSkeleton() {
  return (
    <div className="grid animate-pulse grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {[340, 280, 310, 350].map((h, i) => (
        <div key={i} className="rounded-lg border border-rule bg-surface/80" style={{ height: h }} />
      ))}
    </div>
  );
}

/// Placeholder volumes for Unearth's Collections band.
export function CollectionsSkeleton() {
  return (
    <div className="-mx-5 flex animate-pulse gap-4 overflow-hidden px-5 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:px-0 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="aspect-[4/5] w-[78%] shrink-0 rounded-lg bg-ink/10 sm:w-[46%] md:w-auto" />
      ))}
    </div>
  );
}

export function ArchiveSkeleton() {
  return (
    <div className="animate-pulse divide-y divide-rule">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-5 py-5">
          <div className="h-12 w-11 rounded bg-surface" />
          <div className="h-16 w-16 rounded-xl bg-surface md:h-[72px] md:w-[72px]" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-3 w-20 rounded bg-surface" />
            <div className="h-6 w-2/3 rounded bg-surface" />
            <div className="h-3 w-1/3 rounded bg-surface" />
          </div>
        </div>
      ))}
    </div>
  );
}
