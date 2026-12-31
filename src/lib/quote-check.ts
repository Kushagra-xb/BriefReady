import type {
  ConfirmedRequirement,
  LlmBriefPayload,
  UnclearItem,
} from "./schema";

export interface QuoteMatch {
  start: number;
  end: number;
  matchedText: string;
  matchType: "exact" | "normalized";
}

export interface QuoteVerificationResult {
  confirmedRequirements: ConfirmedRequirement[];
  unclearWording: UnclearItem[];
  verifiedQuotes: number;
  movedToUnclear: number;
}

function makeId(prefix: string, index: number): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${index}-${rand}`;
}

function normalizeChar(ch: string): string {
  if (ch === "\u2018" || ch === "\u2019" || ch === "\u2032") return "'";
  if (ch === "\u201C" || ch === "\u201D" || ch === "\u2033") return '"';
  if (ch === "\u2013" || ch === "\u2014") return "-";
  if (/\s/.test(ch)) return " ";
  return ch;
}

function normalizeWithIndexMap(input: string): {
  normalized: string;
  map: number[];
} {
  let normalized = "";
  const map: number[] = [];
  let pendingSpace = false;
  let pendingSpaceIdx = -1;

  for (let i = 0; i < input.length; i++) {
    const ch = normalizeChar(input[i]);
    if (ch === " ") {
      if (normalized.length > 0 && !pendingSpace) {
        pendingSpace = true;
        pendingSpaceIdx = i;
      }
      continue;
    }
    if (pendingSpace) {
      normalized += " ";
      map.push(pendingSpaceIdx);
      pendingSpace = false;
    }
    normalized += ch;
    map.push(i);
  }

  return { normalized, map };
}

function unwrapOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    const isDouble =
      (first === '"' && last === '"') ||
      (first === "\u201C" && last === "\u201D");
    const isSingle =
      (first === "'" && last === "'") ||
      (first === "\u2018" && last === "\u2019");
    if (isDouble || isSingle) {
      return trimmed.slice(1, -1).trim();
    }
  }
  return trimmed;
}

function hasEnoughContent(quote: string): boolean {
  const nonWs = quote.replace(/\s+/g, "");
  return nonWs.length >= 3;
}

function findSingleCandidate(originalText: string, candidate: string): QuoteMatch | null {
  const trimmed = candidate.trim();
  if (!hasEnoughContent(trimmed)) return null;

  // 1. Strict verbatim substring match.
  const exactIdx = originalText.indexOf(trimmed);
  if (exactIdx !== -1) {
    return {
      start: exactIdx,
      end: exactIdx + trimmed.length,
      matchedText: originalText.slice(exactIdx, exactIdx + trimmed.length),
      matchType: "exact",
    };
  }

  // 2. Normalized whitespace / smart-quote / case-insensitive contiguous match
  // mapped back strictly to the original text slice.
  const origNorm = normalizeWithIndexMap(originalText);
  const quoteNorm = normalizeWithIndexMap(trimmed);
  if (!hasEnoughContent(quoteNorm.normalized)) return null;

  const lowerOrig = origNorm.normalized.toLowerCase();
  const lowerQuote = quoteNorm.normalized.toLowerCase();
  const normIdx = lowerOrig.indexOf(lowerQuote);
  if (normIdx === -1) return null;

  const start = origNorm.map[normIdx];
  const endCharIdx = origNorm.map[normIdx + lowerQuote.length - 1];
  const end = endCharIdx + 1;

  return {
    start,
    end,
    matchedText: originalText.slice(start, end),
    matchType: "normalized",
  };
}

/**
 * Checks whether `quote` exists as a contiguous span inside `originalText`.
 * Rejects empty, overly short, paraphrased, or ellipsis-stitched quotes.
 */
export function findQuoteRange(
  originalText: string,
  quote: string,
): QuoteMatch | null {
  if (!originalText || !quote) return null;

  const direct = findSingleCandidate(originalText, quote);
  if (direct) return direct;

  const unwrapped = unwrapOuterQuotes(quote);
  if (unwrapped !== quote.trim()) {
    return findSingleCandidate(originalText, unwrapped);
  }

  return null;
}

/**
 * Enforces the BriefReady trust rule:
 * Every confirmed requirement must carry a verifiable contiguous quote from `originalRequest`.
 * Any item whose quote cannot be matched is demoted to `unclearWording`.
 */
export function verifyBriefQuotes(
  originalRequest: string,
  payload: Pick<LlmBriefPayload, "confirmedRequirements" | "unclearWording">,
): QuoteVerificationResult {
  const confirmedRequirements: ConfirmedRequirement[] = [];
  const unclearWording: UnclearItem[] = [];
  const seenConfirmedQuotes = new Set<string>();
  const seenUnclearPhrases = new Set<string>();

  let verifiedQuotes = 0;
  let movedToUnclear = 0;

  payload.confirmedRequirements.forEach((req, idx) => {
    const match = findQuoteRange(originalRequest, req.sourceQuote);
    if (match) {
      const dedupeKey = `${req.text.toLowerCase().trim()}::${match.start}-${match.end}`;
      if (seenConfirmedQuotes.has(dedupeKey)) return;
      seenConfirmedQuotes.add(dedupeKey);

      confirmedRequirements.push({
        id: makeId("req", idx),
        text: req.text.trim(),
        sourceQuote: match.matchedText,
        verified: true,
      });
      verifiedQuotes += 1;
      return;
    }

    movedToUnclear += 1;
    const phrase = req.sourceQuote.trim() || req.text.trim();
    const key = phrase.toLowerCase();
    if (seenUnclearPhrases.has(key)) return;
    seenUnclearPhrases.add(key);

    unclearWording.push({
      id: makeId("unc-unv", idx),
      phrase,
      reason: `Unverified quote — not found verbatim in the original request. Moved from Confirmed for review: "${req.text.trim()}"`,
      fromUnverified: true,
    });
  });

  payload.unclearWording.forEach((item, idx) => {
    const phrase = item.phrase.trim();
    const key = phrase.toLowerCase();
    if (!phrase || seenUnclearPhrases.has(key)) return;
    seenUnclearPhrases.add(key);

    unclearWording.push({
      id: makeId("unc", idx),
      phrase,
      reason: item.reason.trim(),
      fromUnverified: false,
    });
  });

  return {
    confirmedRequirements,
    unclearWording,
    verifiedQuotes,
    movedToUnclear,
  };
}
