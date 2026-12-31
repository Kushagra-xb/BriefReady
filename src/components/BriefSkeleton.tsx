"use client";

export function BriefSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Generating and verifying project brief"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-6 w-56 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-5 w-24 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-28 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>

      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
        Extracting requirements, flagging vague wording, and checking every source quote verbatim…
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
            <div className="mb-4 h-4 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="space-y-2.5 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900/50">
              <div className="h-3.5 w-full animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
              <div className="h-3.5 w-11/12 animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
              <div className="h-3.5 w-4/5 animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
              <div className="h-3.5 w-full animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          {[0, 1, 2].map((card) => (
            <div
              key={card}
              className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950/70"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="h-4 w-44 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-5 w-10 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
              </div>
              <div className="space-y-3">
                <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
                <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
