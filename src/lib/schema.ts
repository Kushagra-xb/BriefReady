import { z } from "zod";
import {
  DEFAULT_MAX_INPUT_CHARS,
  MIN_INPUT_CHARS,
  MISSING_DECISION_CATEGORIES,
} from "./constants";

export const missingDecisionCategorySchema = z.enum(MISSING_DECISION_CATEGORIES);
export type MissingDecisionCategory = z.infer<typeof missingDecisionCategorySchema>;

export const confirmedRequirementSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  sourceQuote: z.string().min(1),
  verified: z.boolean().default(true),
});
export type ConfirmedRequirement = z.infer<typeof confirmedRequirementSchema>;

export const unclearItemSchema = z.object({
  id: z.string().min(1),
  phrase: z.string().min(1),
  reason: z.string().min(1),
  fromUnverified: z.boolean().optional(),
});
export type UnclearItem = z.infer<typeof unclearItemSchema>;

export const missingDecisionSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  detail: z.string().min(1),
  category: missingDecisionCategorySchema.default("Other"),
});
export type MissingDecision = z.infer<typeof missingDecisionSchema>;

export const deliverableSchema = z.object({
  id: z.string().min(1),
  item: z.string().min(1),
  done: z.boolean().default(false),
});
export type Deliverable = z.infer<typeof deliverableSchema>;

export const clientQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  context: z.string().default(""),
});
export type ClientQuestion = z.infer<typeof clientQuestionSchema>;

export const briefModeSchema = z.enum(["ai", "basic"]);
export type BriefMode = z.infer<typeof briefModeSchema>;

export const briefStatsSchema = z.object({
  verifiedQuotes: z.number().int().nonnegative(),
  movedToUnclear: z.number().int().nonnegative(),
});
export type BriefStats = z.infer<typeof briefStatsSchema>;

export const projectBriefSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  originalRequest: z.string().min(1),
  mode: briefModeSchema,
  model: z.string().optional(),
  notice: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  stats: briefStatsSchema,
  confirmedRequirements: z.array(confirmedRequirementSchema),
  unclearWording: z.array(unclearItemSchema),
  missingDecisions: z.array(missingDecisionSchema),
  deliverables: z.array(deliverableSchema),
  clientQuestions: z.array(clientQuestionSchema),
});
export type ProjectBrief = z.infer<typeof projectBriefSchema>;

/**
 * Compact schema validated directly against LLM JSON output before server-side quote checks.
 */
export const llmBriefPayloadSchema = z.object({
  title: z.string().trim().min(1).max(120),
  confirmedRequirements: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(400),
        sourceQuote: z.string().trim().min(1).max(600),
      }),
    )
    .max(25),
  unclearWording: z
    .array(
      z.object({
        phrase: z.string().trim().min(1).max(400),
        reason: z.string().trim().min(1).max(400),
      }),
    )
    .max(25),
  missingDecisions: z
    .array(
      z.object({
        topic: z.string().trim().min(1).max(120),
        detail: z.string().trim().min(1).max(400),
        category: z
          .string()
          .trim()
          .transform((val): MissingDecisionCategory => {
            const match = MISSING_DECISION_CATEGORIES.find(
              (c) => c.toLowerCase() === val.toLowerCase(),
            );
            return match ?? "Other";
          }),
      }),
    )
    .max(20),
  deliverables: z
    .array(
      z.object({
        item: z.string().trim().min(1).max(300),
      }),
    )
    .max(25),
  clientQuestions: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(400),
        context: z.string().trim().max(300).default(""),
      }),
    )
    .max(20),
});
export type LlmBriefPayload = z.infer<typeof llmBriefPayloadSchema>;

export function createGenerateRequestSchema(maxChars = DEFAULT_MAX_INPUT_CHARS) {
  return z.object({
    request: z
      .string({ required_error: "Please paste a client project request." })
      .trim()
      .min(
        MIN_INPUT_CHARS,
        `Please enter at least ${MIN_INPUT_CHARS} characters so there is enough context to review.`,
      )
      .max(
        maxChars,
        `Request is too long (maximum ${maxChars.toLocaleString()} characters). Please trim or split it into phases.`,
      ),
  });
}

export const generateResponseSchema = z.object({
  brief: projectBriefSchema,
});
export type GenerateResponse = z.infer<typeof generateResponseSchema>;

export const errorResponseSchema = z.object({
  error: z.string(),
  code: z.enum(["INVALID_INPUT", "RATE_LIMITED", "SERVER_ERROR"]),
});
