"use client";

import { Clock, FileText, Trash2, X } from "lucide-react";
import { useEffect } from "react";
import type { ProjectBrief } from "@/lib/schema";

interface DraftsDrawerProps {
  open: boolean;
  drafts: ProjectBrief[];
  activeDraftId: string | null;
  onClose: () => void;
  onSelect: (draft: ProjectBrief) => void;
  onDelete: (id: string) => void;
}

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DraftsDrawer({
  open,
  drafts,
  activeDraftId,
  onClose,
  onSelect,
  onDelete,
}: DraftsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved local drafts"
    >
      <div
        className="fixed inset-0 bg-zinc-950/35 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3.5 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Saved drafts
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Stored privately in this browser
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drafts"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {drafts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <FileText className="mb-2.5 h-6 w-6 text-zinc-400" aria-hidden="true" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No drafts yet
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Generated briefs save automatically in localStorage.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {drafts.map((draft) => {
                const isActive = draft.id === activeDraftId;
                return (
                  <li
                    key={draft.id}
                    className={`group rounded-lg border transition-colors ${
                      isActive
                        ? "border-emerald-500/50 bg-emerald-50/50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                        : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-start gap-2 p-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(draft);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      >
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {draft.title}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span
                            className={`rounded px-1.5 py-0.5 font-medium ${
                              draft.mode === "ai"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            }`}
                          >
                            {draft.mode === "ai" ? "AI" : "Basic"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatUpdatedAt(draft.updatedAt)}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(draft.id)}
                        aria-label={`Delete draft ${draft.title}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 opacity-70 transition-colors hover:bg-red-50 hover:text-red-600 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
