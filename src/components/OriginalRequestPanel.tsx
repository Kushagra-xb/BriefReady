"use client";

import { Quote, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { findQuoteRange } from "@/lib/quote-check";

export interface ActiveHighlight {
  quote: string;
  tone: "confirmed" | "unclear";
  id: string;
}

interface OriginalRequestPanelProps {
  originalRequest: string;
  activeHighlight: ActiveHighlight | null;
  onClearHighlight: () => void;
  onEditRequest: () => void;
}

export function OriginalRequestPanel({
  originalRequest,
  activeHighlight,
  onClearHighlight,
  onEditRequest,
}: OriginalRequestPanelProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const match = useMemo(() => {
    if (!activeHighlight?.quote) return null;
    return findQuoteRange(originalRequest, activeHighlight.quote);
  }, [originalRequest, activeHighlight]);

  useEffect(() => {
    if (markRef.current) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeHighlight?.id, match]);

  const segments = useMemo(() => {
    if (!match) return null;
    return {
      before: originalRequest.slice(0, match.start),
      highlighted: originalRequest.slice(match.start, match.end),
      after: originalRequest.slice(match.end),
    };
  }, [originalRequest, match]);

  const wordCount = useMemo(
    () => originalRequest.trim().split(/\s+/).filter(Boolean).length,
    [originalRequest],
  );

  return (
    <aside
      aria-label="Original client request"
      className="rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-950/70 lg:sticky lg:top-20"
    >
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2">
          <Quote className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            Original request
          </h2>
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
            {wordCount} words
          </span>
        </div>

        <button
          type="button"
          onClick={onEditRequest}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Revise
        </button>
      </div>

      <div className="px-4 py-4">
        <p className="mb-3 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Quoted verbatim and never altered. Click any verified quote or flagged phrase in the brief to highlight its source here.
        </p>

        {activeHighlight && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-zinc-200/90 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
            <span className="truncate text-zinc-700 dark:text-zinc-300">
              {match ? (
                <>
                  Highlighting{" "}
                  <span className="font-medium">
                    {activeHighlight.tone === "confirmed" ? "verified quote" : "unclear phrase"}
                  </span>
                </>
              ) : (
                "Exact span not found in original text"
              )}
            </span>
            <button
              type="button"
              onClick={onClearHighlight}
              aria-label="Clear highlight"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <blockquote className="max-h-[58vh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-zinc-100 bg-zinc-50/70 p-4 font-sans text-[13.5px] leading-relaxed text-zinc-800 dark:border-zinc-800/70 dark:bg-zinc-900/40 dark:text-zinc-200">
          {segments ? (
            <>
              {segments.before}
              <mark
                key={activeHighlight?.id}
                ref={markRef}
                className={
                  activeHighlight?.tone === "confirmed"
                    ? "quote-highlight-confirmed rounded-[4px] bg-emerald-200/85 px-0.5 text-zinc-950 ring-1 ring-emerald-500/40 dark:bg-emerald-500/30 dark:text-emerald-50 dark:ring-emerald-400/40"
                    : "quote-highlight-unclear rounded-[4px] bg-amber-200/85 px-0.5 text-zinc-950 ring-1 ring-amber-500/40 dark:bg-amber-500/30 dark:text-amber-50 dark:ring-amber-400/40"
                }
              >
                {segments.highlighted}
              </mark>
              {segments.after}
            </>
          ) : (
            originalRequest
          )}
        </blockquote>
      </div>
    </aside>
  );
}
