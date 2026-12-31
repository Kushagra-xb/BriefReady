import type { ProjectBrief } from "./schema";

function formatQuoteBlock(text: string): string {
  return text
    .split("\n")
    .map((line) => (line.trim().length > 0 ? `> ${line}` : ">"))
    .join("\n");
}

export function briefToMarkdown(brief: ProjectBrief): string {
  const lines: string[] = [];

  lines.push(`# ${brief.title}`);
  lines.push("");
  lines.push(
    `*Generated with BriefReady · Mode: ${brief.mode === "ai" ? `AI (${brief.model ?? "Gemini"})` : "Basic mode (rule-based)"} · Verified quotes: ${brief.stats.verifiedQuotes}${brief.stats.movedToUnclear > 0 ? ` · Moved to Unclear: ${brief.stats.movedToUnclear}` : ""}*`,
  );
  lines.push("");

  lines.push("## Original Request");
  lines.push("");
  lines.push(formatQuoteBlock(brief.originalRequest));
  lines.push("");

  lines.push("## Confirmed Requirements");
  lines.push("");
  if (brief.confirmedRequirements.length === 0) {
    lines.push("- *No verified requirements confirmed yet.*");
  } else {
    for (const req of brief.confirmedRequirements) {
      lines.push(`- ${req.text}`);
      lines.push(`  - Source quote: "${req.sourceQuote}"`);
    }
  }
  lines.push("");

  lines.push("## Unclear Wording");
  lines.push("");
  if (brief.unclearWording.length === 0) {
    lines.push("- *No unclear phrases flagged.*");
  } else {
    for (const item of brief.unclearWording) {
      const tag = item.fromUnverified ? " *(unverified quote — review)*" : "";
      lines.push(`- **"${item.phrase}"**${tag} — ${item.reason}`);
    }
  }
  lines.push("");

  lines.push("## Missing Decisions");
  lines.push("");
  if (brief.missingDecisions.length === 0) {
    lines.push("- *No major open decisions recorded.*");
  } else {
    for (const decision of brief.missingDecisions) {
      lines.push(`- **[${decision.category}] ${decision.topic}** — ${decision.detail}`);
    }
  }
  lines.push("");

  lines.push("## Deliverables Checklist");
  lines.push("");
  if (brief.deliverables.length === 0) {
    lines.push("- *No deliverables added yet.*");
  } else {
    for (const d of brief.deliverables) {
      lines.push(`- [${d.done ? "x" : " "}] ${d.item}`);
    }
  }
  lines.push("");

  lines.push("## Questions for the Client");
  lines.push("");
  if (brief.clientQuestions.length === 0) {
    lines.push("- *No client questions listed.*");
  } else {
    brief.clientQuestions.forEach((q, idx) => {
      const ctx = q.context ? ` *(${q.context})*` : "";
      lines.push(`${idx + 1}. ${q.question}${ctx}`);
    });
  }

  return lines.join("\n").trimEnd() + "\n";
}

export function questionsToMarkdown(brief: ProjectBrief): string {
  const lines: string[] = [];
  lines.push(`Hi — thanks for sharing the details for **${brief.title}**.`);
  lines.push("");
  lines.push(
    "Before we lock scope and estimate, could you clarify the following questions?",
  );
  lines.push("");

  if (brief.clientQuestions.length === 0) {
    lines.push("1. Are there any remaining scope, budget, or deadline constraints we should confirm?");
  } else {
    brief.clientQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
  }

  lines.push("");
  lines.push("Once confirmed, we will share the finalized scope and timeline.");

  return lines.join("\n");
}
