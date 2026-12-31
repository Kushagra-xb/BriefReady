import { NextResponse } from "next/server";
import { DEFAULT_MAX_INPUT_CHARS } from "@/lib/constants";
import { buildBasicBrief } from "@/lib/fallback";
import { getBriefProvider, ProviderError } from "@/lib/llm";
import { verifyBriefQuotes } from "@/lib/quote-check";
import {
  createGenerateRequestSchema,
  type ProjectBrief,
} from "@/lib/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getMaxInputChars(): number {
  const raw = Number(process.env.BRIEF_MAX_CHARS);
  if (Number.isFinite(raw) && raw >= 500 && raw <= 50_000) {
    return Math.floor(raw);
  }
  return DEFAULT_MAX_INPUT_CHARS;
}

// Lightweight per-instance rate limit to protect the free-tier API key from rapid burst traffic.
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    requestLog.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  if (requestLog.size > 500) {
    for (const [key, list] of requestLog.entries()) {
      if (list.every((t) => now - t >= WINDOW_MS)) {
        requestLog.delete(key);
      }
    }
  }
  return false;
}

function makeBriefId(): string {
  return `brief-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildFallbackNotice(error: unknown): string {
  if (error instanceof ProviderError) {
    switch (error.kind) {
      case "MISSING_KEY":
        return "Showing a rule-based draft in Basic mode because GEMINI_API_KEY is not configured on this deployment.";
      case "RATE_LIMITED":
        return "Gemini free-tier rate limit was reached. Showing a rule-based draft in Basic mode — try again in a minute for an AI-assisted pass.";
      case "AUTH_ERROR":
        return "AI provider authentication failed. Showing a rule-based draft in Basic mode.";
      case "TIMEOUT":
        return "AI generation timed out after retrying. Showing a rule-based draft in Basic mode.";
      case "INVALID_OUTPUT":
        return "AI returned an invalid brief format after retrying. Showing a rule-based draft in Basic mode.";
      default:
        return "AI service is temporarily unavailable. Showing a rule-based draft in Basic mode.";
    }
  }
  return "AI service is temporarily unavailable. Showing a rule-based draft in Basic mode.";
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const clientIp = forwarded?.split(",")[0]?.trim() || "local";

  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      {
        error:
          "Too many requests in a short window. Please wait a minute before generating another brief.",
        code: "RATE_LIMITED",
      },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid request body. Expected JSON with a \"request\" field.",
        code: "INVALID_INPUT",
      },
      { status: 400 },
    );
  }

  const maxChars = getMaxInputChars();
  const parsed = createGenerateRequestSchema(maxChars).safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Please provide a valid project request.";
    return NextResponse.json(
      { error: firstIssue, code: "INVALID_INPUT" },
      { status: 400 },
    );
  }

  const originalRequest = parsed.data.request;

  try {
    const provider = getBriefProvider();
    const { payload, model } = await provider.generateBrief(originalRequest);

    const verified = verifyBriefQuotes(originalRequest, payload);
    const now = new Date().toISOString();

    const brief: ProjectBrief = {
      id: makeBriefId(),
      title: payload.title,
      originalRequest,
      mode: "ai",
      model,
      notice:
        verified.movedToUnclear > 0
          ? `${verified.movedToUnclear} item${verified.movedToUnclear === 1 ? " was" : "s were"} moved from Confirmed to Unclear because the source quote could not be verified verbatim.`
          : undefined,
      createdAt: now,
      updatedAt: now,
      stats: {
        verifiedQuotes: verified.verifiedQuotes,
        movedToUnclear: verified.movedToUnclear,
      },
      confirmedRequirements: verified.confirmedRequirements,
      unclearWording: verified.unclearWording,
      missingDecisions: payload.missingDecisions.map((item, idx) => ({
        id: `miss-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        topic: item.topic,
        detail: item.detail,
        category: item.category,
      })),
      deliverables: payload.deliverables.map((item, idx) => ({
        id: `del-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        item: item.item,
        done: false,
      })),
      clientQuestions: payload.clientQuestions.map((item, idx) => ({
        id: `q-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        question: item.question,
        context: item.context,
      })),
    };

    return NextResponse.json({ brief }, { status: 200 });
  } catch (error) {
    const notice = buildFallbackNotice(error);
    const fallbackBrief = buildBasicBrief(originalRequest, notice);
    return NextResponse.json({ brief: fallbackBrief }, { status: 200 });
  }
}
