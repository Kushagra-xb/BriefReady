"use client";

import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  FilePlus2,
  FolderOpen,
  Info,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "@/lib/constants";
import { briefToMarkdown, questionsToMarkdown } from "@/lib/export-md";
import { SAMPLE_REQUEST } from "@/lib/sample";
import { generateResponseSchema, type ProjectBrief } from "@/lib/schema";
import { localBriefStorage } from "@/lib/storage";
import { BriefSections } from "./BriefSections";
import { BriefSkeleton } from "./BriefSkeleton";
import { DraftsDrawer } from "./DraftsDrawer";
import {
  OriginalRequestPanel,
  type ActiveHighlight,
} from "./OriginalRequestPanel";
import { ThemeToggle } from "./ThemeToggle";

export function BriefReadyApp() {
  const [input, setInput] = useState("");
  const [brief, setBrief] = useState<ProjectBrief | null>(null);
  const [drafts, setDrafts] = useState<ProjectBrief[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<"brief" | "questions" | null>(null);
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);

  useEffect(() => {
    const savedDrafts = localBriefStorage.listDrafts();
    setDrafts(savedDrafts);
    const activeId = localBriefStorage.getActiveDraftId();
    if (activeId) {
      const found = savedDrafts.find((d) => d.id === activeId);
      if (found) {
        setBrief(found);
        setInput(found.originalRequest);
      }
    }
  }, []);

  const persistBrief = useCallback((next: ProjectBrief) => {
    setBrief(next);
    const updatedList = localBriefStorage.saveDraft(next);
    setDrafts(updatedList);
  }, []);

  const handleUpdateBrief = useCallback(
    (updater: (prev: ProjectBrief) => ProjectBrief) => {
      setBrief((prev) => {
        if (!prev) return prev;
        const next = { ...updater(prev), updatedAt: new Date().toISOString() };
        const updatedList = localBriefStorage.saveDraft(next);
        setDrafts(updatedList);
        return next;
      });
    },
    [],
  );

  const handleGenerate = async () => {
    const trimmed = input.trim();
    if (!trimmed) {
      setError("Paste a client project request first, or click “Try sample”.");
      return;
    }
    if (trimmed.length < MIN_INPUT_CHARS) {
      setError(
        `Please enter at least ${MIN_INPUT_CHARS} characters so there is enough context to review.`,
      );
      return;
    }
    if (trimmed.length > MAX_INPUT_CHARS) {
      setError(
        `Request exceeds ${MAX_INPUT_CHARS.toLocaleString()} characters. Please trim or split it into phases.`,
      );
      return;
    }

    setError(null);
    setNoticeDismissed(false);
    setActiveHighlight(null);
    setLoading(true);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: trimmed }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          data?.error ||
            "Could not generate a brief right now. Please try again in a moment.",
        );
        return;
      }

      const parsed = generateResponseSchema.safeParse(data);
      if (!parsed.success) {
        setError("Received an unexpected response format from the server.");
        return;
      }

      persistBrief(parsed.data.brief);
    } catch {
      setError(
        "Network error — check your connection and try generating again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (target: "brief" | "questions") => {
    if (!brief) return;
    const text =
      target === "brief" ? briefToMarkdown(brief) : questionsToMarkdown(brief);

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for older or restricted clipboard contexts.
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }

    setCopiedTarget(target);
    window.setTimeout(() => {
      setCopiedTarget((curr) => (curr === target ? null : curr));
    }, 1800);
  };

  const handleNewBrief = () => {
    setBrief(null);
    setInput("");
    setError(null);
    setActiveHighlight(null);
    setNoticeDismissed(false);
    localBriefStorage.setActiveDraftId(null);
  };

  const handleReviseOriginal = () => {
    if (!brief) return;
    setInput(brief.originalRequest);
    setBrief(null);
    setActiveHighlight(null);
    setError(null);
    localBriefStorage.setActiveDraftId(null);
  };

  const handleSelectDraft = (draft: ProjectBrief) => {
    setBrief(draft);
    setInput(draft.originalRequest);
    setError(null);
    setActiveHighlight(null);
    setNoticeDismissed(false);
    localBriefStorage.setActiveDraftId(draft.id);
  };

  const handleDeleteDraft = (id: string) => {
    const next = localBriefStorage.deleteDraft(id);
    setDrafts(next);
    if (brief?.id === id) {
      setBrief(null);
      setInput("");
      setActiveHighlight(null);
    }
  };

  const charCount = input.length;
  const nearLimit = charCount > MAX_INPUT_CHARS * 0.9;
  const overLimit = charCount > MAX_INPUT_CHARS;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-zinc-50/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/85">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={handleNewBrief}
            className="flex items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
                <path d="M8.5 11h5" />
                <path d="M8.5 8.2h2.5" />
              </svg>
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              BriefReady
            </span>
          </button>

          <div className="flex items-center gap-2">
            {brief && !loading && (
              <button
                type="button"
                onClick={handleNewBrief}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">New brief</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open saved drafts"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Drafts</span>
              {drafts.length > 0 && (
                <span className="rounded bg-zinc-100 px-1.5 py-0.2 font-mono text-[10.5px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {drafts.length}
                </span>
              )}
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <BriefSkeleton />
        ) : brief ? (
          <div className="space-y-5">
            {/* Brief Toolbar */}
            <div className="flex flex-col gap-3 border-b border-zinc-200/80 pb-4 dark:border-zinc-800/80 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 flex-1 space-y-1.5">
                <input
                  type="text"
                  value={brief.title}
                  onChange={(e) =>
                    handleUpdateBrief((prev) => ({
                      ...prev,
                      title: e.target.value,
                    }))
                  }
                  aria-label="Brief title"
                  className="w-full max-w-xl rounded-md bg-transparent px-1 py-0.5 text-xl font-semibold tracking-tight text-zinc-950 transition-colors hover:bg-zinc-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:text-zinc-50 dark:hover:bg-zinc-900 dark:focus:bg-zinc-900"
                />

                <div className="flex flex-wrap items-center gap-2 px-1 text-xs">
                  {brief.mode === "ai" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      AI · {brief.model ?? "Gemini"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                      <Info className="h-3 w-3" aria-hidden="true" />
                      Basic mode
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    {brief.stats.verifiedQuotes} quote
                    {brief.stats.verifiedQuotes === 1 ? "" : "s"} verified
                  </span>

                  {brief.stats.movedToUnclear > 0 && (
                    <span className="rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                      {brief.stats.movedToUnclear} moved to Unclear
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("questions")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {copiedTarget === "questions" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      Copied questions
                    </>
                  ) : (
                    <>
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy questions
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy("brief")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  {copiedTarget === "brief" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" aria-hidden="true" />
                      Copied brief
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy brief
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Live announcement for clipboard feedback */}
            <div className="sr-only" aria-live="polite">
              {copiedTarget === "brief"
                ? "Brief copied as Markdown."
                : copiedTarget === "questions"
                  ? "Client questions copied."
                  : ""}
            </div>

            {/* Mode or Trust Check Notice */}
            {brief.notice && !noticeDismissed && (
              <div
                role="status"
                className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  brief.mode === "basic"
                    ? "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                    : "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <p>{brief.notice}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNoticeDismissed(true)}
                  aria-label="Dismiss notice"
                  className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Split Workspace: desktop side-by-side, mobile stacked */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <OriginalRequestPanel
                  originalRequest={brief.originalRequest}
                  activeHighlight={activeHighlight}
                  onClearHighlight={() => setActiveHighlight(null)}
                  onEditRequest={handleReviseOriginal}
                />
              </div>

              <div className="lg:col-span-7">
                <BriefSections
                  brief={brief}
                  activeQuoteKey={activeHighlight?.id ?? null}
                  onHighlightQuote={(quote, tone, key) =>
                    setActiveHighlight({ quote, tone, id: key })
                  }
                  onUpdateBrief={handleUpdateBrief}
                />
              </div>
            </div>
          </div>
        ) : (
          /* First-screen input experience */
          <div className="mx-auto max-w-3xl pt-4 sm:pt-10">
            <div className="mb-6 space-y-2.5">
              <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
                Turn vague client requests into reviewable briefs.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-[15px]">
                Paste an email, message, or call note. BriefReady separates confirmed requirements from unclear wording and missing decisions — and checks every source quote verbatim.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-950 sm:p-5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="client-request-input"
                  className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
                >
                  Client request
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInput(SAMPLE_REQUEST);
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                  >
                    Try sample
                  </button>
                  {input.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setInput("");
                        setError(null);
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id="client-request-input"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                rows={9}
                placeholder="Paste a messy client email, WhatsApp note, or Slack message here…"
                className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-3 text-sm leading-relaxed text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900"
              />

              {error && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <span
                    className={`font-mono ${
                      overLimit
                        ? "font-medium text-red-600 dark:text-red-400"
                        : nearLimit
                          ? "font-medium text-amber-600 dark:text-amber-400"
                          : ""
                    }`}
                  >
                    {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}
                  </span>
                  <span className="hidden sm:inline text-zinc-400 dark:text-zinc-600">·</span>
                  <span className="hidden sm:inline">
                    <kbd className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      Ctrl/⌘
                    </kbd>{" "}
                    +{" "}
                    <kbd className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      Enter
                    </kbd>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={overLimit}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  Generate brief
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Unverified quotes auto-moved to Unclear
              </span>
              <span>No login required</span>
              <span>Drafts stay in your browser</span>
            </div>
          </div>
        )}
      </main>

      <DraftsDrawer
        open={drawerOpen}
        drafts={drafts}
        activeDraftId={brief?.id ?? null}
        onClose={() => setDrawerOpen(false)}
        onSelect={handleSelectDraft}
        onDelete={handleDeleteDraft}
      />
    </div>
  );
}
