import { describe, expect, it } from "vitest";

import {
  humanizeFieldLabel,
  parseFriendlyScalar,
} from "./friendly-input-builder";

describe("friendly-input-builder helpers", () => {
  it("humanizes camelCase and snake_case field keys", () => {
    expect(humanizeFieldLabel("customerName")).toBe("Customer Name");
    expect(humanizeFieldLabel("recipient_email")).toBe("Recipient email");
    expect(humanizeFieldLabel("priority")).toBe("Priority");
  });

  it("parses numbers, booleans, and strings cleanly", () => {
    expect(parseFriendlyScalar("250")).toBe(250);
    expect(parseFriendlyScalar("true")).toBe(true);
    expect(parseFriendlyScalar("false")).toBe(false);
    expect(parseFriendlyScalar("John Doe")).toBe("John Doe");
    expect(parseFriendlyScalar("{{trigger.customerName}}")).toBe(
      "{{trigger.customerName}}",
    );
  });
});
