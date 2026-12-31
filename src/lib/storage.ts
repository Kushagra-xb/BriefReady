import { z } from "zod";
import { STORAGE_KEYS } from "./constants";
import { projectBriefSchema, type ProjectBrief } from "./schema";

const draftsArraySchema = z.array(projectBriefSchema);

export interface BriefStorage {
  listDrafts(): ProjectBrief[];
  saveDraft(brief: ProjectBrief): ProjectBrief[];
  deleteDraft(id: string): ProjectBrief[];
  getActiveDraftId(): string | null;
  setActiveDraftId(id: string | null): void;
  getTheme(): "light" | "dark" | null;
  setTheme(theme: "light" | "dark"): void;
}

const MAX_DRAFTS = 25;

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

/**
 * localStorage-backed draft store.
 * Swap this module with a database/API adapter in future rounds without changing UI components.
 */
export const localBriefStorage: BriefStorage = {
  listDrafts(): ProjectBrief[] {
    if (!canUseStorage()) return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.drafts);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const result = draftsArraySchema.safeParse(parsed);
      if (!result.success) return [];
      return result.data.sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
    } catch {
      return [];
    }
  },

  saveDraft(brief: ProjectBrief): ProjectBrief[] {
    if (!canUseStorage()) return [brief];
    const current = this.listDrafts();
    const updatedBrief: ProjectBrief = {
      ...brief,
      updatedAt: new Date().toISOString(),
    };
    const next = [
      updatedBrief,
      ...current.filter((item) => item.id !== updatedBrief.id),
    ].slice(0, MAX_DRAFTS);

    try {
      window.localStorage.setItem(STORAGE_KEYS.drafts, JSON.stringify(next));
      window.localStorage.setItem(STORAGE_KEYS.activeDraftId, updatedBrief.id);
    } catch {
      // Ignore quota errors gracefully; the in-memory draft still stays usable.
    }
    return next;
  },

  deleteDraft(id: string): ProjectBrief[] {
    if (!canUseStorage()) return [];
    const next = this.listDrafts().filter((item) => item.id !== id);
    try {
      window.localStorage.setItem(STORAGE_KEYS.drafts, JSON.stringify(next));
      if (this.getActiveDraftId() === id) {
        if (next[0]) {
          window.localStorage.setItem(STORAGE_KEYS.activeDraftId, next[0].id);
        } else {
          window.localStorage.removeItem(STORAGE_KEYS.activeDraftId);
        }
      }
    } catch {
      // Ignore storage errors.
    }
    return next;
  },

  getActiveDraftId(): string | null {
    if (!canUseStorage()) return null;
    try {
      return window.localStorage.getItem(STORAGE_KEYS.activeDraftId);
    } catch {
      return null;
    }
  },

  setActiveDraftId(id: string | null): void {
    if (!canUseStorage()) return;
    try {
      if (id) {
        window.localStorage.setItem(STORAGE_KEYS.activeDraftId, id);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.activeDraftId);
      }
    } catch {
      // Ignore storage errors.
    }
  },

  getTheme(): "light" | "dark" | null {
    if (!canUseStorage()) return null;
    try {
      const value = window.localStorage.getItem(STORAGE_KEYS.theme);
      return value === "dark" || value === "light" ? value : null;
    } catch {
      return null;
    }
  },

  setTheme(theme: "light" | "dark"): void {
    if (!canUseStorage()) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors.
    }
  },
};
