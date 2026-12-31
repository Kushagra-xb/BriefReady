"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CheckSquare,
  HelpCircle,
  ListChecks,
  MessageSquare,
  Pencil,
  Plus,
  Quote,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { MISSING_DECISION_CATEGORIES } from "@/lib/constants";
import { findQuoteRange } from "@/lib/quote-check";
import type {
  ClientQuestion,
  ConfirmedRequirement,
  Deliverable,
  MissingDecision,
  MissingDecisionCategory,
  ProjectBrief,
  UnclearItem,
} from "@/lib/schema";

interface BriefSectionsProps {
  brief: ProjectBrief;
  activeQuoteKey: string | null;
  onHighlightQuote: (quote: string, tone: "confirmed" | "unclear", key: string) => void;
  onUpdateBrief: (updater: (prev: ProjectBrief) => ProjectBrief) => void;
}

function makeItemId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function SectionCard({
  id,
  icon,
  title,
  count,
  subtitle,
  action,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  count: number;
  subtitle: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-950/70"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {icon}
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {title}
            </h2>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              {count}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {subtitle}
          </p>
        </div>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-500";

const smallBtnPrimary =
  "inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200";

const smallBtnGhost =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50";

export function BriefSections({
  brief,
  activeQuoteKey,
  onHighlightQuote,
  onUpdateBrief,
}: BriefSectionsProps) {
  // Confirmed requirements add/edit state
  const [addingReq, setAddingReq] = useState(false);
  const [newReqText, setNewReqText] = useState("");
  const [newReqQuote, setNewReqQuote] = useState("");
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editReqDraft, setEditReqDraft] = useState({ text: "", sourceQuote: "" });

  // Unclear wording add/edit state
  const [addingUnclear, setAddingUnclear] = useState(false);
  const [newUnclearPhrase, setNewUnclearPhrase] = useState("");
  const [newUnclearReason, setNewUnclearReason] = useState("");
  const [editingUnclearId, setEditingUnclearId] = useState<string | null>(null);
  const [editUnclearDraft, setEditUnclearDraft] = useState({ phrase: "", reason: "" });

  // Missing decisions add/edit state
  const [addingDecision, setAddingDecision] = useState(false);
  const [newDecision, setNewDecision] = useState<{
    topic: string;
    detail: string;
    category: MissingDecisionCategory;
  }>({ topic: "", detail: "", category: "Scope" });
  const [editingDecisionId, setEditingDecisionId] = useState<string | null>(null);
  const [editDecisionDraft, setEditDecisionDraft] = useState<{
    topic: string;
    detail: string;
    category: MissingDecisionCategory;
  }>({ topic: "", detail: "", category: "Scope" });

  // Deliverables add/edit state
  const [addingDel, setAddingDel] = useState(false);
  const [newDelItem, setNewDelItem] = useState("");
  const [editingDelId, setEditingDelId] = useState<string | null>(null);
  const [editDelText, setEditDelText] = useState("");

  // Questions add/edit state
  const [addingQ, setAddingQ] = useState(false);
  const [newQText, setNewQText] = useState("");
  const [newQContext, setNewQContext] = useState("");
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [editQDraft, setEditQDraft] = useState({ question: "", context: "" });

  const recalcVerified = (list: ConfirmedRequirement[]) =>
    list.filter((item) => item.verified).length;

  const doneDeliverables = brief.deliverables.filter((d) => d.done).length;

  // --- Confirmed requirement handlers ---
  const addRequirement = () => {
    const text = newReqText.trim();
    if (!text) return;
    const rawQuote = newReqQuote.trim();
    const match = rawQuote ? findQuoteRange(brief.originalRequest, rawQuote) : null;
    const entry: ConfirmedRequirement = {
      id: makeItemId("req"),
      text,
      sourceQuote: match ? match.matchedText : rawQuote || "Added manually during review",
      verified: Boolean(match),
    };
    onUpdateBrief((prev) => {
      const next = [...prev.confirmedRequirements, entry];
      return {
        ...prev,
        confirmedRequirements: next,
        stats: { ...prev.stats, verifiedQuotes: recalcVerified(next) },
      };
    });
    setNewReqText("");
    setNewReqQuote("");
    setAddingReq(false);
  };

  const saveEditRequirement = (id: string) => {
    const text = editReqDraft.text.trim();
    if (!text) return;
    const rawQuote = editReqDraft.sourceQuote.trim();
    const match = rawQuote ? findQuoteRange(brief.originalRequest, rawQuote) : null;
    onUpdateBrief((prev) => {
      const next = prev.confirmedRequirements.map((r) =>
        r.id === id
          ? {
              ...r,
              text,
              sourceQuote: match ? match.matchedText : rawQuote || "Edited manually",
              verified: Boolean(match),
            }
          : r,
      );
      return {
        ...prev,
        confirmedRequirements: next,
        stats: { ...prev.stats, verifiedQuotes: recalcVerified(next) },
      };
    });
    setEditingReqId(null);
  };

  const deleteRequirement = (id: string) => {
    onUpdateBrief((prev) => {
      const next = prev.confirmedRequirements.filter((r) => r.id !== id);
      return {
        ...prev,
        confirmedRequirements: next,
        stats: { ...prev.stats, verifiedQuotes: recalcVerified(next) },
      };
    });
  };

  // --- Unclear wording handlers ---
  const addUnclear = () => {
    const phrase = newUnclearPhrase.trim();
    const reason = newUnclearReason.trim();
    if (!phrase || !reason) return;
    const entry: UnclearItem = {
      id: makeItemId("unc"),
      phrase,
      reason,
      fromUnverified: false,
    };
    onUpdateBrief((prev) => ({
      ...prev,
      unclearWording: [...prev.unclearWording, entry],
    }));
    setNewUnclearPhrase("");
    setNewUnclearReason("");
    setAddingUnclear(false);
  };

  const saveEditUnclear = (id: string) => {
    const phrase = editUnclearDraft.phrase.trim();
    const reason = editUnclearDraft.reason.trim();
    if (!phrase || !reason) return;
    onUpdateBrief((prev) => ({
      ...prev,
      unclearWording: prev.unclearWording.map((u) =>
        u.id === id ? { ...u, phrase, reason } : u,
      ),
    }));
    setEditingUnclearId(null);
  };

  const deleteUnclear = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      unclearWording: prev.unclearWording.filter((u) => u.id !== id),
    }));
  };

  // --- Missing decisions handlers ---
  const addDecision = () => {
    const topic = newDecision.topic.trim();
    const detail = newDecision.detail.trim();
    if (!topic || !detail) return;
    const entry: MissingDecision = {
      id: makeItemId("miss"),
      topic,
      detail,
      category: newDecision.category,
    };
    onUpdateBrief((prev) => ({
      ...prev,
      missingDecisions: [...prev.missingDecisions, entry],
    }));
    setNewDecision({ topic: "", detail: "", category: "Scope" });
    setAddingDecision(false);
  };

  const saveEditDecision = (id: string) => {
    const topic = editDecisionDraft.topic.trim();
    const detail = editDecisionDraft.detail.trim();
    if (!topic || !detail) return;
    onUpdateBrief((prev) => ({
      ...prev,
      missingDecisions: prev.missingDecisions.map((m) =>
        m.id === id ? { ...m, topic, detail, category: editDecisionDraft.category } : m,
      ),
    }));
    setEditingDecisionId(null);
  };

  const deleteDecision = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      missingDecisions: prev.missingDecisions.filter((m) => m.id !== id),
    }));
  };

  // --- Deliverables handlers ---
  const addDeliverable = () => {
    const item = newDelItem.trim();
    if (!item) return;
    const entry: Deliverable = { id: makeItemId("del"), item, done: false };
    onUpdateBrief((prev) => ({
      ...prev,
      deliverables: [...prev.deliverables, entry],
    }));
    setNewDelItem("");
    setAddingDel(false);
  };

  const toggleDeliverable = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((d) =>
        d.id === id ? { ...d, done: !d.done } : d,
      ),
    }));
  };

  const saveEditDeliverable = (id: string) => {
    const item = editDelText.trim();
    if (!item) return;
    onUpdateBrief((prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((d) =>
        d.id === id ? { ...d, item } : d,
      ),
    }));
    setEditingDelId(null);
  };

  const deleteDeliverable = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      deliverables: prev.deliverables.filter((d) => d.id !== id),
    }));
  };

  // --- Client questions handlers ---
  const addQuestion = () => {
    const question = newQText.trim();
    if (!question) return;
    const entry: ClientQuestion = {
      id: makeItemId("q"),
      question,
      context: newQContext.trim(),
    };
    onUpdateBrief((prev) => ({
      ...prev,
      clientQuestions: [...prev.clientQuestions, entry],
    }));
    setNewQText("");
    setNewQContext("");
    setAddingQ(false);
  };

  const saveEditQuestion = (id: string) => {
    const question = editQDraft.question.trim();
    if (!question) return;
    onUpdateBrief((prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.map((q) =>
        q.id === id ? { ...q, question, context: editQDraft.context.trim() } : q,
      ),
    }));
    setEditingQId(null);
  };

  const deleteQuestion = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.filter((q) => q.id !== id),
    }));
  };

  const jumpLinks = [
    { id: "sec-confirmed", label: "Confirmed", count: brief.confirmedRequirements.length },
    { id: "sec-unclear", label: "Unclear", count: brief.unclearWording.length },
    { id: "sec-missing", label: "Missing", count: brief.missingDecisions.length },
    { id: "sec-deliverables", label: "Deliverables", count: brief.deliverables.length },
    { id: "sec-questions", label: "Questions", count: brief.clientQuestions.length },
  ];

  return (
    <div className="space-y-4">
      <nav
        aria-label="Brief sections"
        className="flex flex-wrap items-center gap-1.5"
      >
        {jumpLinks.map((link) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <span>{link.label}</span>
            <span className="font-mono text-[10.5px] text-zinc-400 dark:text-zinc-500">
              {link.count}
            </span>
          </a>
        ))}
      </nav>

      {/* 1. Confirmed Requirements */}
      <SectionCard
        id="sec-confirmed"
        icon={<CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />}
        title="Confirmed requirements"
        count={brief.confirmedRequirements.length}
        subtitle="Explicit asks backed by an exact quote checked against the original request."
        action={
          <button
            type="button"
            onClick={() => setAddingReq((v) => !v)}
            className={smallBtnGhost}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        }
      >
        {brief.confirmedRequirements.length === 0 && !addingReq ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No quote-verified requirements yet. Add one manually or tighten the client request.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {brief.confirmedRequirements.map((req) => {
              const isEditing = editingReqId === req.id;
              const isHighlighted = activeQuoteKey === req.id;

              return (
                <li
                  key={req.id}
                  className="rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-3 dark:border-zinc-800/80 dark:bg-zinc-900/40"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editReqDraft.text}
                        onChange={(e) =>
                          setEditReqDraft((d) => ({ ...d, text: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingReqId(null);
                        }}
                        aria-label="Edit requirement text"
                        className={inputCls}
                        placeholder="Requirement statement"
                      />
                      <input
                        type="text"
                        value={editReqDraft.sourceQuote}
                        onChange={(e) =>
                          setEditReqDraft((d) => ({ ...d, sourceQuote: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingReqId(null);
                        }}
                        aria-label="Edit source quote"
                        className={`${inputCls} font-mono text-xs`}
                        placeholder="Exact source quote from the original request"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditRequirement(req.id)}
                          className={smallBtnPrimary}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingReqId(null)}
                          className={smallBtnGhost}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-sm font-medium leading-snug text-zinc-900 dark:text-zinc-100">
                          {req.text}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onHighlightQuote(req.sourceQuote, "confirmed", req.id)
                            }
                            title="Highlight source quote in original request"
                            className={`inline-flex max-w-full items-start gap-1.5 rounded-md border px-2 py-1 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                              isHighlighted
                                ? "border-emerald-500/60 bg-emerald-100/80 text-emerald-950 dark:border-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-100"
                                : "border-zinc-200 bg-white text-zinc-600 hover:border-emerald-400/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-emerald-500/50 dark:hover:text-zinc-100"
                            }`}
                          >
                            <Quote className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            <span className="break-words">&ldquo;{req.sourceQuote}&rdquo;</span>
                          </button>

                          {req.verified ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              Verified
                            </span>
                          ) : (
                            <span className="rounded-full bg-zinc-200/80 px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                              Manual
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReqId(req.id);
                            setEditReqDraft({ text: req.text, sourceQuote: req.sourceQuote });
                          }}
                          aria-label={`Edit requirement: ${req.text}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRequirement(req.id)}
                          aria-label={`Delete requirement: ${req.text}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {addingReq && (
          <div className="mt-3 space-y-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/50 p-3 dark:border-zinc-700 dark:bg-zinc-900/30">
            <input
              type="text"
              value={newReqText}
              onChange={(e) => setNewReqText(e.target.value)}
              placeholder="New confirmed requirement"
              aria-label="New confirmed requirement"
              className={inputCls}
            />
            <input
              type="text"
              value={newReqQuote}
              onChange={(e) => setNewReqQuote(e.target.value)}
              placeholder="Optional exact source quote from original (auto-verified)"
              aria-label="Source quote for new requirement"
              className={`${inputCls} font-mono text-xs`}
            />
            <div className="flex items-center gap-2">
              <button type="button" onClick={addRequirement} className={smallBtnPrimary}>
                Add requirement
              </button>
              <button
                type="button"
                onClick={() => setAddingReq(false)}
                className={smallBtnGhost}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* 2. Unclear Wording */}
      <SectionCard
        id="sec-unclear"
        icon={<AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />}
        title="Unclear wording"
        count={brief.unclearWording.length}
        subtitle="Ambiguous terms, tentative scope, or quotes that could not be verified verbatim."
        action={
          <button
            type="button"
            onClick={() => setAddingUnclear((v) => !v)}
            className={smallBtnGhost}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        }
      >
        {brief.unclearWording.length === 0 && !addingUnclear ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No unclear phrases flagged.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {brief.unclearWording.map((item) => {
              const isEditing = editingUnclearId === item.id;
              const isHighlighted = activeQuoteKey === item.id;
              const canHighlight = Boolean(findQuoteRange(brief.originalRequest, item.phrase));

              return (
                <li
                  key={item.id}
                  className="rounded-lg border border-amber-200/70 bg-amber-50/40 p-3 dark:border-amber-500/20 dark:bg-amber-500/5"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editUnclearDraft.phrase}
                        onChange={(e) =>
                          setEditUnclearDraft((d) => ({ ...d, phrase: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingUnclearId(null);
                        }}
                        aria-label="Edit unclear phrase"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={editUnclearDraft.reason}
                        onChange={(e) =>
                          setEditUnclearDraft((d) => ({ ...d, reason: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingUnclearId(null);
                        }}
                        aria-label="Edit reason it is unclear"
                        className={inputCls}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditUnclear(item.id)}
                          className={smallBtnPrimary}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingUnclearId(null)}
                          className={smallBtnGhost}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {canHighlight ? (
                            <button
                              type="button"
                              onClick={() =>
                                onHighlightQuote(item.phrase, "unclear", item.id)
                              }
                              title="Highlight phrase in original request"
                              className={`rounded-md border px-2 py-0.5 text-left font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                                isHighlighted
                                  ? "border-amber-500 bg-amber-200/80 text-amber-950 dark:border-amber-400 dark:bg-amber-500/30 dark:text-amber-50"
                                  : "border-amber-300/70 bg-white text-amber-900 hover:bg-amber-100/70 dark:border-amber-500/30 dark:bg-zinc-950 dark:text-amber-300 dark:hover:bg-amber-500/15"
                              }`}
                            >
                              &ldquo;{item.phrase}&rdquo;
                            </button>
                          ) : (
                            <span className="rounded-md border border-amber-300/60 bg-white px-2 py-0.5 font-mono text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-zinc-950 dark:text-amber-300">
                              &ldquo;{item.phrase}&rdquo;
                            </span>
                          )}

                          {item.fromUnverified && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 dark:text-amber-300">
                              Moved from Confirmed
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {item.reason}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUnclearId(item.id);
                            setEditUnclearDraft({ phrase: item.phrase, reason: item.reason });
                          }}
                          aria-label={`Edit unclear phrase: ${item.phrase}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-amber-100/70 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteUnclear(item.id)}
                          aria-label={`Delete unclear phrase: ${item.phrase}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {addingUnclear && (
          <div className="mt-3 space-y-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/50 p-3 dark:border-zinc-700 dark:bg-zinc-900/30">
            <input
              type="text"
              value={newUnclearPhrase}
              onChange={(e) => setNewUnclearPhrase(e.target.value)}
              placeholder='Ambiguous phrase (e.g. "modern look")'
              aria-label="New unclear phrase"
              className={inputCls}
            />
            <input
              type="text"
              value={newUnclearReason}
              onChange={(e) => setNewUnclearReason(e.target.value)}
              placeholder="Why it needs clarification"
              aria-label="Reason new phrase is unclear"
              className={inputCls}
            />
            <div className="flex items-center gap-2">
              <button type="button" onClick={addUnclear} className={smallBtnPrimary}>
                Add item
              </button>
              <button
                type="button"
                onClick={() => setAddingUnclear(false)}
                className={smallBtnGhost}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* 3. Missing Decisions */}
      <SectionCard
        id="sec-missing"
        icon={<HelpCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />}
        title="Missing decisions"
        count={brief.missingDecisions.length}
        subtitle="Key project choices absent from the request (budget, timeline, users, platform, etc.)."
        action={
          <button
            type="button"
            onClick={() => setAddingDecision((v) => !v)}
            className={smallBtnGhost}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        }
      >
        {brief.missingDecisions.length === 0 && !addingDecision ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No missing decisions listed.
          </p>
        ) : (
          <ul className="space-y-2">
            {brief.missingDecisions.map((decision) => {
              const isEditing = editingDecisionId === decision.id;

              return (
                <li
                  key={decision.id}
                  className="rounded-lg border border-zinc-200/80 bg-zinc-50/50 p-3 dark:border-zinc-800/80 dark:bg-zinc-900/40"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <select
                          value={editDecisionDraft.category}
                          onChange={(e) =>
                            setEditDecisionDraft((d) => ({
                              ...d,
                              category: e.target.value as MissingDecisionCategory,
                            }))
                          }
                          aria-label="Decision category"
                          className={inputCls}
                        >
                          {MISSING_DECISION_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editDecisionDraft.topic}
                          onChange={(e) =>
                            setEditDecisionDraft((d) => ({ ...d, topic: e.target.value }))
                          }
                          aria-label="Decision topic"
                          className={`${inputCls} sm:col-span-2`}
                        />
                      </div>
                      <input
                        type="text"
                        value={editDecisionDraft.detail}
                        onChange={(e) =>
                          setEditDecisionDraft((d) => ({ ...d, detail: e.target.value }))
                        }
                        aria-label="Decision detail"
                        className={inputCls}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditDecision(decision.id)}
                          className={smallBtnPrimary}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDecisionId(null)}
                          className={smallBtnGhost}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-indigo-700 dark:text-indigo-400">
                            {decision.category}
                          </span>
                          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {decision.topic}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {decision.detail}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDecisionId(decision.id);
                            setEditDecisionDraft({
                              topic: decision.topic,
                              detail: decision.detail,
                              category: decision.category,
                            });
                          }}
                          aria-label={`Edit missing decision: ${decision.topic}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDecision(decision.id)}
                          aria-label={`Delete missing decision: ${decision.topic}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {addingDecision && (
          <div className="mt-3 space-y-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/50 p-3 dark:border-zinc-700 dark:bg-zinc-900/30">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={newDecision.category}
                onChange={(e) =>
                  setNewDecision((d) => ({
                    ...d,
                    category: e.target.value as MissingDecisionCategory,
                  }))
                }
                aria-label="New decision category"
                className={inputCls}
              >
                {MISSING_DECISION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newDecision.topic}
                onChange={(e) =>
                  setNewDecision((d) => ({ ...d, topic: e.target.value }))
                }
                placeholder="Missing decision topic"
                aria-label="New decision topic"
                className={`${inputCls} sm:col-span-2`}
              />
            </div>
            <input
              type="text"
              value={newDecision.detail}
              onChange={(e) =>
                setNewDecision((d) => ({ ...d, detail: e.target.value }))
              }
              placeholder="What needs to be decided before build starts"
              aria-label="New decision detail"
              className={inputCls}
            />
            <div className="flex items-center gap-2">
              <button type="button" onClick={addDecision} className={smallBtnPrimary}>
                Add decision
              </button>
              <button
                type="button"
                onClick={() => setAddingDecision(false)}
                className={smallBtnGhost}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* 4. Deliverables Checklist */}
      <SectionCard
        id="sec-deliverables"
        icon={<ListChecks className="h-4 w-4 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />}
        title="Deliverables checklist"
        count={brief.deliverables.length}
        subtitle={
          brief.deliverables.length > 0
            ? `${doneDeliverables} of ${brief.deliverables.length} checked off for sign-off.`
            : "Tangible outputs and clarification milestones tied to the brief."
        }
        action={
          <button
            type="button"
            onClick={() => setAddingDel((v) => !v)}
            className={smallBtnGhost}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        }
      >
        {brief.deliverables.length === 0 && !addingDel ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No deliverables yet.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {brief.deliverables.map((del) => {
              const isEditing = editingDelId === del.id;
              return (
                <li
                  key={del.id}
                  className="rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:border-zinc-200 hover:bg-zinc-50/70 dark:hover:border-zinc-800 dark:hover:bg-zinc-900/50"
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editDelText}
                        onChange={(e) => setEditDelText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingDelId(null);
                          if (e.key === "Enter") saveEditDeliverable(del.id);
                        }}
                        aria-label="Edit deliverable"
                        className={`${inputCls} flex-1`}
                      />
                      <button
                        type="button"
                        onClick={() => saveEditDeliverable(del.id)}
                        className={smallBtnPrimary}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDelId(null)}
                        className={smallBtnGhost}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={del.done}
                          onChange={() => toggleDeliverable(del.id)}
                          className="mt-1 h-4 w-4 rounded border-zinc-300 accent-emerald-600 focus:ring-emerald-500 dark:border-zinc-700"
                        />
                        <span
                          className={`text-sm leading-snug ${
                            del.done
                              ? "text-zinc-400 line-through dark:text-zinc-500"
                              : "text-zinc-800 dark:text-zinc-200"
                          }`}
                        >
                          {del.item}
                        </span>
                      </label>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDelId(del.id);
                            setEditDelText(del.item);
                          }}
                          aria-label={`Edit deliverable: ${del.item}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDeliverable(del.id)}
                          aria-label={`Delete deliverable: ${del.item}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {addingDel && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/50 p-3 dark:border-zinc-700 dark:bg-zinc-900/30">
            <input
              type="text"
              value={newDelItem}
              onChange={(e) => setNewDelItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addDeliverable();
              }}
              placeholder="New deliverable or sign-off item"
              aria-label="New deliverable"
              className={`${inputCls} flex-1`}
            />
            <button type="button" onClick={addDeliverable} className={smallBtnPrimary}>
              <CheckSquare className="h-3 w-3" aria-hidden="true" />
              Add
            </button>
            <button
              type="button"
              onClick={() => setAddingDel(false)}
              className={smallBtnGhost}
            >
              Cancel
            </button>
          </div>
        )}
      </SectionCard>

      {/* 5. Questions for the Client */}
      <SectionCard
        id="sec-questions"
        icon={<MessageSquare className="h-4 w-4 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />}
        title="Questions for the client"
        count={brief.clientQuestions.length}
        subtitle="Ready to copy and send before quoting or starting development."
        action={
          <button
            type="button"
            onClick={() => setAddingQ((v) => !v)}
            className={smallBtnGhost}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        }
      >
        {brief.clientQuestions.length === 0 && !addingQ ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No client questions added yet.
          </p>
        ) : (
          <ol className="space-y-2">
            {brief.clientQuestions.map((q, idx) => {
              const isEditing = editingQId === q.id;
              return (
                <li
                  key={q.id}
                  className="rounded-lg border border-zinc-200/80 bg-zinc-50/50 p-3 dark:border-zinc-800/80 dark:bg-zinc-900/40"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editQDraft.question}
                        onChange={(e) =>
                          setEditQDraft((d) => ({ ...d, question: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingQId(null);
                        }}
                        aria-label="Edit client question"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={editQDraft.context}
                        onChange={(e) =>
                          setEditQDraft((d) => ({ ...d, context: e.target.value }))
                        }
                        aria-label="Edit question label"
                        placeholder="Optional tag (e.g. Budget, Timeline)"
                        className={inputCls}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditQuestion(q.id)}
                          className={smallBtnPrimary}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingQId(null)}
                          className={smallBtnGhost}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-200/80 font-mono text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug text-zinc-900 dark:text-zinc-100">
                            {q.question}
                          </p>
                          {q.context && (
                            <span className="mt-1 inline-block text-[11px] text-zinc-500 dark:text-zinc-400">
                              {q.context}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQId(q.id);
                            setEditQDraft({ question: q.question, context: q.context });
                          }}
                          aria-label={`Edit question ${idx + 1}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteQuestion(q.id)}
                          aria-label={`Delete question ${idx + 1}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {addingQ && (
          <div className="mt-3 space-y-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/50 p-3 dark:border-zinc-700 dark:bg-zinc-900/30">
            <input
              type="text"
              value={newQText}
              onChange={(e) => setNewQText(e.target.value)}
              placeholder="Question to send the client"
              aria-label="New client question"
              className={inputCls}
            />
            <input
              type="text"
              value={newQContext}
              onChange={(e) => setNewQContext(e.target.value)}
              placeholder="Optional short tag (e.g. Payments, Timeline)"
              aria-label="Context tag for new question"
              className={inputCls}
            />
            <div className="flex items-center gap-2">
              <button type="button" onClick={addQuestion} className={smallBtnPrimary}>
                Add question
              </button>
              <button
                type="button"
                onClick={() => setAddingQ(false)}
                className={smallBtnGhost}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
