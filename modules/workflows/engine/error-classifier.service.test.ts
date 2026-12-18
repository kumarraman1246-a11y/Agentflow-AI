import { describe, expect, it } from "vitest";
import { z } from "zod";

import { classifyError } from "./error-classifier.service";

describe("classifyError", () => {
  it("classifies ZodError as non-recoverable validation_error", () => {
    const parsed = z.object({ count: z.number() }).safeParse({ count: "bad" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const classified = classifyError(parsed.error);
      expect(classified.category).toBe("validation_error");
      expect(classified.recoverable).toBe(false);
    }
  });

  it("classifies 429 rate limit errors as recoverable rate_limit", () => {
    const err = Object.assign(new Error("Too many requests"), { status: 429 });
    const classified = classifyError(err);
    expect(classified.category).toBe("rate_limit");
    expect(classified.recoverable).toBe(true);
  });

  it("classifies ETIMEDOUT and timeout messages as recoverable timeout", () => {
    const err = Object.assign(new Error("Request timed out"), {
      code: "ETIMEDOUT",
    });
    const classified = classifyError(err);
    expect(classified.category).toBe("timeout");
    expect(classified.recoverable).toBe(true);
  });

  it("classifies ECONNRESET and 503 as recoverable transient_network", () => {
    const err = Object.assign(new Error("Service unavailable"), { status: 503 });
    const classified = classifyError(err);
    expect(classified.category).toBe("transient_network");
    expect(classified.recoverable).toBe(true);
  });

  it("classifies 401/403 as non-recoverable auth_error", () => {
    const err = Object.assign(new Error("Unauthorized API key"), {
      status: 401,
    });
    const classified = classifyError(err);
    expect(classified.category).toBe("auth_error");
    expect(classified.recoverable).toBe(false);
  });

  it("classifies cancellation and approval rejection as non-recoverable", () => {
    expect(classifyError(new Error("Workflow execution was cancelled."))).toMatchObject({
      category: "cancelled",
      recoverable: false,
    });

    expect(
      classifyError({
        code: "APPROVAL_REJECTED",
        message: "Approval rejected by user",
      }),
    ).toMatchObject({
      category: "approval_rejected",
      recoverable: false,
    });
  });
});
