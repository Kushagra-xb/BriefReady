import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildBasicBrief } from "../src/lib/fallback";
import { findQuoteRange, verifyBriefQuotes } from "../src/lib/quote-check";

const SAMPLE = `Hey! We run a physiotherapy clinic with 3 locations.
Patients should be able to pick a clinic location, choose a therapist, and book or reschedule a 45-minute appointment.
We also need “automated SMS reminders” 24 hours before each session.
It should look modern and feel really effortless. Maybe later we can add online package payments, not sure yet.`;

describe("findQuoteRange", () => {
  it("matches exact verbatim substring with exact offsets", () => {
    const quote = "choose a therapist, and book or reschedule a 45-minute appointment";
    const match = findQuoteRange(SAMPLE, quote);
    assert.ok(match);
    assert.equal(match.matchType, "exact");
    assert.equal(match.matchedText, quote);
    assert.equal(SAMPLE.slice(match.start, match.end), quote);
  });

  it("matches across collapsed whitespace and line breaks while returning original slice", () => {
    const quote = "3 locations. Patients should be able to pick a clinic location";
    const match = findQuoteRange(SAMPLE, quote);
    assert.ok(match);
    assert.equal(match.matchType, "normalized");
    assert.equal(
      match.matchedText,
      "3 locations.\nPatients should be able to pick a clinic location",
    );
  });

  it("normalizes smart quotes and outer wrapping quotes", () => {
    const quote = '"automated SMS reminders" 24 hours before each session';
    const match = findQuoteRange(SAMPLE, quote);
    assert.ok(match);
    assert.equal(
      match.matchedText,
      "“automated SMS reminders” 24 hours before each session",
    );
  });

  it("rejects fabricated or paraphrased quotes", () => {
    assert.equal(findQuoteRange(SAMPLE, "Patients must pay via Stripe"), null);
    assert.equal(findQuoteRange(SAMPLE, "pick a clinic and get SMS"), null);
  });

  it("rejects ellipsis-stitched non-contiguous quotes", () => {
    assert.equal(
      findQuoteRange(SAMPLE, "3 locations... automated SMS reminders"),
      null,
    );
  });

  it("rejects empty and overly short quotes", () => {
    assert.equal(findQuoteRange(SAMPLE, ""), null);
    assert.equal(findQuoteRange(SAMPLE, "   "), null);
    assert.equal(findQuoteRange(SAMPLE, "we"), null);
  });
});

describe("verifyBriefQuotes", () => {
  it("keeps verified requirements and demotes hallucinated quotes to unclearWording", () => {
    const result = verifyBriefQuotes(SAMPLE, {
      confirmedRequirements: [
        {
          text: "Support booking and rescheduling 45-minute appointments",
          sourceQuote: "book or reschedule a 45-minute appointment",
        },
        {
          text: "Support Apple Pay and Google Pay checkout",
          sourceQuote: "accept Apple Pay and Google Pay",
        },
        {
          text: "Send reminders before sessions",
          sourceQuote: "We need... 24 hours before each session",
        },
      ],
      unclearWording: [
        {
          phrase: "modern",
          reason: "Subjective visual goal without references.",
        },
      ],
    });

    assert.equal(result.verifiedQuotes, 1);
    assert.equal(result.movedToUnclear, 2);
    assert.equal(result.confirmedRequirements.length, 1);
    assert.equal(result.confirmedRequirements[0].verified, true);
    assert.equal(
      result.confirmedRequirements[0].sourceQuote,
      "book or reschedule a 45-minute appointment",
    );

    const movedItems = result.unclearWording.filter((u) => u.fromUnverified);
    assert.equal(movedItems.length, 2);
    assert.ok(
      movedItems[0].reason.includes("Unverified quote"),
      "demoted item should explain why it was moved",
    );

    const flaggedOriginal = result.unclearWording.find((u) => !u.fromUnverified);
    assert.equal(flaggedOriginal?.phrase, "modern");
  });

  it("buildBasicBrief obeys the same quote verification contract", () => {
    const brief = buildBasicBrief(SAMPLE, "Basic mode test");
    assert.equal(brief.mode, "basic");
    assert.equal(brief.originalRequest, SAMPLE);
    assert.ok(brief.confirmedRequirements.length >= 1);
    for (const req of brief.confirmedRequirements) {
      assert.equal(req.verified, true);
      assert.ok(findQuoteRange(SAMPLE, req.sourceQuote));
    }
    assert.ok(brief.unclearWording.length >= 1);
    assert.ok(brief.missingDecisions.length >= 1);
    assert.ok(brief.clientQuestions.length >= 1);
  });

  it("buildBasicBrief keeps vague, hedged, and open-ended clauses out of Confirmed", () => {
    const request = [
      "We want a modern, premium booking app that feels effortless.",
      "Patients should book or reschedule a 45-minute appointment.",
      "We also need automated SMS reminders 24 hours before each session and a simple dashboard where our front desk can mark patients as checked in or no-show.",
      "Maybe later we can add video guides, not sure yet.",
      "Need this ASAP and please keep it affordable.",
      "Let me know what else you need, etc.",
    ].join(" ");

    const brief = buildBasicBrief(request, "Basic mode test");
    const forbidden = /\b(?:modern|premium|effortless|asap|affordable|maybe|not sure|simple|etc)\b/i;

    for (const req of brief.confirmedRequirements) {
      assert.ok(
        !forbidden.test(req.sourceQuote),
        `Vague/hedged quote leaked into Confirmed: ${req.sourceQuote}`,
      );
      assert.ok(
        request.includes(req.sourceQuote),
        `Confirmed quote is not an exact substring: ${req.sourceQuote}`,
      );
    }

    assert.ok(
      brief.confirmedRequirements.some((r) =>
        r.sourceQuote.includes("book or reschedule a 45-minute appointment"),
      ),
    );
    assert.ok(
      brief.confirmedRequirements.some((r) =>
        r.sourceQuote.includes("automated SMS reminders 24 hours before each session"),
      ),
    );
    assert.ok(
      !brief.confirmedRequirements.some((r) =>
        r.text.startsWith("Explicit exclusion:"),
      ),
      "hyphenated 'no-show' must not be treated as a negation",
    );

    for (const u of brief.unclearWording) {
      assert.ok(
        request.includes(u.phrase),
        `Unclear phrase is not an exact substring: ${u.phrase}`,
      );
    }
  });

  it("buildBasicBrief preserves negations as explicit exclusions in Confirmed", () => {
    const request =
      "We need a public menu page for our bakery. No payments for now. We don't need a login.";
    const brief = buildBasicBrief(request, "Basic mode test");

    const noPayments = brief.confirmedRequirements.find((r) =>
      r.sourceQuote.includes("No payments for now"),
    );
    const noLogin = brief.confirmedRequirements.find((r) =>
      r.sourceQuote.includes("We don't need a login"),
    );

    assert.ok(noPayments, "expected 'No payments for now' in Confirmed");
    assert.match(noPayments.text, /explicit exclusion/i);
    assert.match(noPayments.text, /No payments for now/);

    assert.ok(noLogin, "expected 'We don't need a login' in Confirmed");
    assert.match(noLogin.text, /explicit exclusion/i);
    assert.match(noLogin.text, /don't need a login/i);

    assert.ok(
      !brief.missingDecisions.some((m) => m.category === "Auth & Roles"),
      "explicit 'We don't need a login' should satisfy Auth & Roles check",
    );
  });
});
