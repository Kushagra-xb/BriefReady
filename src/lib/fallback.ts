import { verifyBriefQuotes } from "./quote-check";
import type {
  ClientQuestion,
  Deliverable,
  MissingDecision,
  MissingDecisionCategory,
  ProjectBrief,
} from "./schema";

interface VaguePattern {
  regex: RegExp;
  reason: string;
}

const VAGUE_PATTERNS: VaguePattern[] = [
  {
    regex: /\b(?:asap|soon|quickly|urgent(?:ly)?|fast turnaround|right away|in a couple of weeks)\b/i,
    reason: "Timeline is subjective — replace with an exact launch date or milestone.",
  },
  {
    regex: /\b(?:modern|clean|minimal|sleek|premium|cool|fresh|professional|beautiful|nice)(?:\s+(?:look|design|ui|feel|aesthetic|site|app|branding))?\b/i,
    reason: "Subjective visual description — needs reference links or brand guidelines.",
  },
  {
    regex: /\blike\s+[A-Z][\w\s&+-]{1,25}(?:\s+meets\s+[A-Z][\w\s&+-]{1,25})?\b/,
    reason: "Analogy leaves scope open — specify which exact flows to borrow and what to skip.",
  },
  {
    regex: /\b(?:not sure|not certain|not clear|maybe|probably|might|possibly|perhaps|later|eventually|TBD|to be decided|ideally|if possible|would be nice|nice to have)\b/i,
    reason: "Decision is still tentative — confirm whether it belongs in v1 or later.",
  },
  {
    regex: /\b(?:cheap|affordable|reasonable budget|low cost|budget[- ]friendly|not too expensive)\b/i,
    reason: "Cost expectation is unquantified — needs a target range or hard cap.",
  },
  {
    regex: /\b(?:simple|easy|intuitive|seamless|user[- ]friendly|smooth|effortless)\b/i,
    reason: "Quality adjective without measurable criteria or specific UX constraints.",
  },
  {
    regex: /\b(?:etc\.?|and stuff|and more|similar things|things like that|all that)\b/i,
    reason: "Open-ended list — enumerate exact features so scope cannot drift.",
  },
  {
    regex: /\b(?:scalable|fast|secure|robust|ai[- ]powered|smart)\b/i,
    reason: "Technical buzzword without target load, latency, compliance, or feature detail.",
  },
  {
    regex: /\b(?:mobile[- ]friendly|works everywhere|on all devices)\b/i,
    reason: "Clarify whether this means responsive web, PWA, or native iOS/Android apps.",
  },
];

interface DecisionCheck {
  category: MissingDecisionCategory;
  topic: string;
  detail: string;
  presentRegex: RegExp;
  question: string;
}

const DECISION_CHECKS: DecisionCheck[] = [
  {
    category: "Budget",
    topic: "Budget range",
    detail: "No explicit monetary budget or cost ceiling is stated.",
    presentRegex: /(?:\$|₹|€|£|usd|inr|eur|gbp|budget\s*(?:is|of|:)\s*\d)/i,
    question: "What budget range (or hard cap) is approved for this first version?",
  },
  {
    category: "Timeline",
    topic: "Exact launch date & milestones",
    detail: "No concrete delivery date or review schedule is confirmed.",
    presentRegex: /\b(?:january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}\/\d{1,2}|\d{4}-\d{2}-\d{2}|deadline\s+(?:is|on)\s+\w+\s+\d|\bin\s+\d+\s+(?:days|weeks|months))\b/i,
    question: "What is the target launch date, and are there any fixed external deadlines or events?",
  },
  {
    category: "Users",
    topic: "Target users & roles",
    detail: "Primary user segments and staff/admin roles are not clearly bounded.",
    presentRegex: /\b(?:target audience|end users are|built for\s+\w+\s+who|\d+\s+users)\b/i,
    question: "Who are the exact primary user groups (and internal admin/staff roles) for v1?",
  },
  {
    category: "Platform",
    topic: "Target platform & devices",
    detail: "Unclear whether delivery is responsive web, native mobile, desktop, or both.",
    presentRegex: /\b(?:responsive web app|web only|ios and android|native ios|native android|react native|flutter|desktop app)\b/i,
    question: "Which platforms must v1 support on day one (responsive web, iOS, Android, desktop)?",
  },
  {
    category: "Auth & Roles",
    topic: "Accounts, login & permissions",
    detail: "Authentication requirements and role permissions are unspecified.",
    presentRegex: /\b(?:sso|oauth|magic link|email\/password|no login|(?:don'?t|do not|won'?t|will not)\s+need\s+(?:a\s+|any\s+)?login|without\s+(?:a\s+|any\s+)?login|guest checkout|rbac|role[- ]based)\b/i,
    question: "Do users need accounts/login, and what distinct permission levels (admin, staff, customer) are required?",
  },
  {
    category: "Integrations",
    topic: "Third-party integrations & data",
    detail: "Existing tools, payment gateways, CRMs, or migration sources are not specified.",
    presentRegex: /\b(?:stripe|razorpay|shopify|salesforce|hubspot|google calendar|twilio|sendgrid|api integration)\b/i,
    question: "Which existing tools, payment gateways, calendars, or data sources must this integrate with?",
  },
  {
    category: "Content & Assets",
    topic: "Copy, branding & media ownership",
    detail: "Unclear who provides logo, brand kit, copywriting, and imagery.",
    presentRegex: /\b(?:brand kit|style guide|figma file|copy is ready|we will provide copy)\b/i,
    question: "Will you provide final brand assets, copy, and photography, or should those be scoped separately?",
  },
  {
    category: "Success Metric",
    topic: "Definition of success",
    detail: "No measurable KPI or acceptance criteria defined for launch.",
    presentRegex: /\b(?:kpi|conversion rate|measure success|success metric|acceptance criteria)\b/i,
    question: "How will you measure whether v1 is successful 30 days after launch?",
  },
];

const REQUIREMENT_VERB_REGEX =
  /\b(?:need|needs|want|wants|must|should|require|requires|build|create|allow|lets?|enable|support|include|show|send|track|manage|book|schedule|accept|collect|export|import|upload|search|filter|notify|display|handle)\b/i;

// Explicit scope exclusions / negations (avoids matching hyphenated terms like "no-show"
// or hedges like "not sure" / "not certain").
const EXCLUSION_REGEX =
  /\b(?:no\s+(?!show\b|-\w)[a-z]|none\b|never\b|without\b|don'?t\b|do not\b|doesn'?t\b|does not\b|won'?t\b|will not\b|can'?t\b|cannot\b|shouldn'?t\b|should not\b|not\s+(?:needed|required|included|in scope|now|for now)\b|out of scope\b|exclud(?:e|ed|ing)\b|skip\b)/i;

const CLAUSE_SPLIT_REGEX =
  /\s+[—–-]\s+|\s*;\s*|,\s+(?:and|but|while|plus|also|however|though|except)\s+|\s+(?:and|but|however)\s+(?=(?:a|an|we|our|they|users?|patients?|customers?|clients?|staff|admin|front desk|it|there|please|no|don'?t|do not|never|won'?t|will not|without|maybe|later|possibly|perhaps|not sure|keep|avoid|skip|exclude)\b)/i;

function makeId(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 8)}`;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
}

function splitClauses(sentence: string): string[] {
  return sentence
    .split(CLAUSE_SPLIT_REGEX)
    .map((part) => part.replace(/^[,;:\s]+|[\s,;:.!?]+$/g, "").trim())
    .filter((part) => part.length >= 4);
}

function deriveTitle(originalRequest: string): string {
  const firstSentence = splitSentences(originalRequest)[0] ?? originalRequest.trim();
  const cleaned = firstSentence.replace(/^(hi|hello|hey|dear)[^,.!]*[,.\s]+/i, "").trim();
  const words = cleaned.split(/\s+/).slice(0, 7).join(" ");
  if (words.length < 4) return "Draft Project Brief";
  const capped = words.length > 56 ? `${words.slice(0, 53).trim()}...` : words;
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

function summarizeRequirement(clause: string): string {
  const trimmed = clause.replace(/\s+/g, " ").trim();
  return trimmed.length > 180 ? `${trimmed.slice(0, 177).trim()}...` : trimmed;
}

function findVagueMatches(clause: string): { phrase: string; reason: string }[] {
  const hits: { phrase: string; reason: string }[] = [];
  for (const pattern of VAGUE_PATTERNS) {
    const m = clause.match(pattern.regex);
    if (m && m[0]) {
      const phrase = m[0].trim();
      if (phrase.length >= 3) {
        hits.push({ phrase, reason: pattern.reason });
      }
    }
  }
  return hits;
}

/**
 * Deterministic rule-based brief generator ("Basic mode").
 * Used when the Gemini API key is missing, rate-limited, or fails validation after retry.
 * Splits sentences into clauses so vague, hedged, or open-ended wording never enters Confirmed,
 * while preserving explicit negations as exclusions with exact original substrings.
 */
export function buildBasicBrief(
  originalRequest: string,
  notice: string,
): ProjectBrief {
  const sentences = splitSentences(originalRequest);
  const rawConfirmed: { text: string; sourceQuote: string }[] = [];
  const rawUnclear: { phrase: string; reason: string }[] = [];
  const seenPhrases = new Set<string>();

  const pushUnclear = (phrase: string, reason: string) => {
    const clean = phrase.trim();
    if (clean.length < 3) return;
    const key = clean.toLowerCase();
    if (seenPhrases.has(key)) return;
    seenPhrases.add(key);
    rawUnclear.push({ phrase: clean, reason });
  };

  for (const sentence of sentences) {
    const clauses = splitClauses(sentence);
    for (const clause of clauses) {
      const vagueHits = findVagueMatches(clause);

      // Core rule: any clause with subjective, hedged, or open-ended text goes to Unclear — never Confirmed.
      if (vagueHits.length > 0) {
        for (const hit of vagueHits) {
          pushUnclear(hit.phrase, hit.reason);
        }
        continue;
      }

      // Explicit negations / exclusions stay in Confirmed with their negative wording preserved.
      if (EXCLUSION_REGEX.test(clause)) {
        if (rawConfirmed.length < 12) {
          rawConfirmed.push({
            text: `Explicit exclusion: ${summarizeRequirement(clause)}`,
            sourceQuote: clause,
          });
        }
        continue;
      }

      // Only concrete, non-vague, non-hedged clauses with an action/requirement verb are Confirmed.
      if (REQUIREMENT_VERB_REGEX.test(clause) && rawConfirmed.length < 12) {
        rawConfirmed.push({
          text: summarizeRequirement(clause),
          sourceQuote: clause,
        });
      }
    }
  }

  const verified = verifyBriefQuotes(originalRequest, {
    confirmedRequirements: rawConfirmed,
    unclearWording: rawUnclear,
  });

  const missingDecisions: MissingDecision[] = [];
  const clientQuestions: ClientQuestion[] = [];

  DECISION_CHECKS.forEach((check, idx) => {
    if (!check.presentRegex.test(originalRequest)) {
      missingDecisions.push({
        id: makeId("miss", idx),
        topic: check.topic,
        detail: check.detail,
        category: check.category,
      });
      clientQuestions.push({
        id: makeId("q-miss", idx),
        question: check.question,
        context: check.topic,
      });
    }
  });

  verified.unclearWording.slice(0, 4).forEach((item, idx) => {
    clientQuestions.push({
      id: makeId("q-unc", idx),
      question: `Could you clarify what "${item.phrase}" means in concrete terms?`,
      context: "Unclear wording",
    });
  });

  const deliverables: Deliverable[] = [
    {
      id: makeId("del", 0),
      item: "Confirm final scope, target users, and v1 acceptance criteria with client",
      done: false,
    },
    {
      id: makeId("del", 1),
      item: "Resolve open missing decisions (budget, timeline, platform, integrations)",
      done: false,
    },
  ];

  verified.confirmedRequirements.slice(0, 6).forEach((req, idx) => {
    const snippet = req.text.length > 90 ? `${req.text.slice(0, 87).trim()}...` : req.text;
    deliverables.push({
      id: makeId("del-req", idx),
      item: `Specify and validate requirement: ${snippet}`,
      done: false,
    });
  });

  deliverables.push({
    id: makeId("del-end", 0),
    item: "Approve written project brief and clickable flow wireframe before build",
    done: false,
  });

  const now = new Date().toISOString();

  return {
    id: makeId("brief", 0),
    title: deriveTitle(originalRequest),
    originalRequest,
    mode: "basic",
    notice,
    createdAt: now,
    updatedAt: now,
    stats: {
      verifiedQuotes: verified.verifiedQuotes,
      movedToUnclear: verified.movedToUnclear,
    },
    confirmedRequirements: verified.confirmedRequirements,
    unclearWording: verified.unclearWording,
    missingDecisions,
    deliverables,
    clientQuestions,
  };
}
