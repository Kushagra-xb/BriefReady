import { llmBriefPayloadSchema, type LlmBriefPayload } from "./schema";

export type ProviderErrorKind =
  | "MISSING_KEY"
  | "RATE_LIMITED"
  | "AUTH_ERROR"
  | "TIMEOUT"
  | "INVALID_OUTPUT"
  | "NETWORK_ERROR"
  | "PROVIDER_ERROR";

export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;
  readonly retryable: boolean;
  readonly status?: number;

  constructor(
    kind: ProviderErrorKind,
    message: string,
    retryable = false,
    status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
    this.kind = kind;
    this.retryable = retryable;
    this.status = status;
  }
}

export interface ProviderResult {
  payload: LlmBriefPayload;
  model: string;
}

export interface BriefProvider {
  readonly name: string;
  generateBrief(requestText: string): Promise<ProviderResult>;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 18_000;

const SYSTEM_INSTRUCTION = `You are BriefReady, a strict project brief analyst.
Your job is to turn a vague client project request into a structured, reviewable JSON brief WITHOUT inventing any requirement.

TRUST RULES (CRITICAL):
1. NEVER invent, extrapolate, or assume features, platforms, budgets, timelines, or user roles that are not explicitly stated.
2. Every item in "confirmedRequirements" MUST include a "sourceQuote" copied VERBATIM as a contiguous substring from the client's original text. Never paraphrase a quote, never change punctuation, and never use "..." to stitch sentences together.
3. If something is implied, vague, hedged ("maybe", "not sure", "modern", "premium", "effortless", "ASAP", "like X", "affordable", "etc."), put it in "unclearWording" instead of "confirmedRequirements".
3b. Keep explicit negations (e.g., "No payments for now", "We don't need a login") in "confirmedRequirements" as explicit exclusions, preserving the negative wording and exact sourceQuote.
4. List unstated essential choices (Budget, Timeline, Users, Platform, Scope, Integrations, Auth & Roles, Success Metric, Content & Assets) in "missingDecisions".
5. Keep "deliverables" strictly anchored to confirmed items and the discovery/clarification artifacts needed to resolve unknowns — do not fabricate unrequested features.
6. Write concise, direct, copy-ready "clientQuestions" that help the user get concrete answers fast.

Return ONLY valid JSON matching this exact structure (no markdown fences, no commentary):
{
  "title": "Short 3-7 word project title",
  "confirmedRequirements": [
    { "text": "Clear statement of explicit requirement", "sourceQuote": "exact contiguous quote from original" }
  ],
  "unclearWording": [
    { "phrase": "exact vague phrase from original", "reason": "Why it is ambiguous or incomplete" }
  ],
  "missingDecisions": [
    { "topic": "Short topic name", "detail": "What decision is missing", "category": "Budget|Timeline|Users|Platform|Scope|Integrations|Auth & Roles|Success Metric|Content & Assets|Other" }
  ],
  "deliverables": [
    { "item": "Concrete deliverable or clarification milestone" }
  ],
  "clientQuestions": [
    { "question": "Direct question for the client", "context": "Short label (e.g. Budget, Timeline, Unclear scope)" }
  ]
}`;

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    const firstBrace = unfenced.indexOf("{");
    const lastBrace = unfenced.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Response did not contain valid JSON.");
  }
}

export class GeminiProvider implements BriefProvider {
  readonly name = "gemini";
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey?: string, model?: string) {
    this.apiKey = (apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
    this.model = (model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL).trim();
  }

  private async callOnce(requestText: string): Promise<LlmBriefPayload> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }],
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Analyze this client project request and return the JSON brief.\n\nCLIENT REQUEST:\n"""\n${requestText}\n"""`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new ProviderError(
            "RATE_LIMITED",
            "Gemini API rate limit reached for this free-tier key.",
            false,
            429,
          );
        }
        if (response.status === 401 || response.status === 403) {
          throw new ProviderError(
            "AUTH_ERROR",
            "Gemini API key was rejected. Check GEMINI_API_KEY on the server.",
            false,
            response.status,
          );
        }
        if (response.status >= 500) {
          throw new ProviderError(
            "PROVIDER_ERROR",
            `Gemini service returned HTTP ${response.status}.`,
            true,
            response.status,
          );
        }
        throw new ProviderError(
          "PROVIDER_ERROR",
          `Gemini request failed (HTTP ${response.status}). Check GEMINI_MODEL (${this.model}).`,
          false,
          response.status,
        );
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim() ?? "";

      if (!rawText) {
        throw new ProviderError(
          "INVALID_OUTPUT",
          "Gemini returned an empty response.",
          true,
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = extractJsonObject(rawText);
      } catch {
        throw new ProviderError(
          "INVALID_OUTPUT",
          "Gemini response could not be parsed as valid JSON.",
          true,
        );
      }

      const validated = llmBriefPayloadSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new ProviderError(
          "INVALID_OUTPUT",
          "Gemini response did not match the required brief schema.",
          true,
        );
      }

      return validated.data;
    } catch (error) {
      if (error instanceof ProviderError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new ProviderError(
          "TIMEOUT",
          "Gemini request timed out.",
          true,
        );
      }
      throw new ProviderError(
        "NETWORK_ERROR",
        "Could not reach Gemini API from the server.",
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async generateBrief(requestText: string): Promise<ProviderResult> {
    if (!this.apiKey) {
      throw new ProviderError(
        "MISSING_KEY",
        "GEMINI_API_KEY is not configured on the server.",
        false,
      );
    }

    let lastError: ProviderError | null = null;

    // Initial attempt + 1 automatic retry for retryable errors (invalid JSON, schema mismatch, 5xx, timeout).
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const payload = await this.callOnce(requestText);
        return { payload, model: this.model };
      } catch (err) {
        const providerErr =
          err instanceof ProviderError
            ? err
            : new ProviderError("PROVIDER_ERROR", "Unexpected provider error.", false);
        lastError = providerErr;
        if (!providerErr.retryable || attempt === 1) {
          throw providerErr;
        }
      }
    }

    throw lastError ?? new ProviderError("PROVIDER_ERROR", "Failed to generate brief.", false);
  }
}

/**
 * Provider factory — swap or extend providers here in future rounds
 * (e.g., OpenAI, Anthropic, local model, or cached replay) without touching API routes or UI.
 */
export function getBriefProvider(): BriefProvider {
  return new GeminiProvider();
}
