export const MIN_INPUT_CHARS = 12;
export const DEFAULT_MAX_INPUT_CHARS = 12000;

export const MAX_INPUT_CHARS = DEFAULT_MAX_INPUT_CHARS;

export const MISSING_DECISION_CATEGORIES = [
  "Budget",
  "Timeline",
  "Users",
  "Platform",
  "Scope",
  "Integrations",
  "Auth & Roles",
  "Success Metric",
  "Content & Assets",
  "Other",
] as const;

export const STORAGE_KEYS = {
  drafts: "briefready.drafts.v1",
  activeDraftId: "briefready.activeDraftId.v1",
  theme: "briefready.theme.v1",
} as const;
