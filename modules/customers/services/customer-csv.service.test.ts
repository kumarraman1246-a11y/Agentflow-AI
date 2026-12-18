import { describe, expect, it } from "vitest";
import {
  parseCustomerCsv,
  serializeCustomersToCsv,
} from "./customer-csv.service";

describe("customer-csv.service", () => {
  it("parses CSV with quoted commas and maps columns", () => {
    const csv = [
      "name,email,company,notes",
      '"Ada Lovelace",ada@analytical.io,"Analytical Engines, Ltd.","VIP lead"',
      "Grace Hopper,grace@navy.mil,US Navy,",
    ].join("\n");

    const rows = parseCustomerCsv(csv);
    expect(rows).toEqual([
      {
        name: "Ada Lovelace",
        email: "ada@analytical.io",
        phone: undefined,
        company: "Analytical Engines, Ltd.",
        notes: "VIP lead",
      },
      {
        name: "Grace Hopper",
        email: "grace@navy.mil",
        phone: undefined,
        company: "US Navy",
        notes: undefined,
      },
    ]);
  });

  it("serializes customers to RFC-4180 CSV", () => {
    const csv = serializeCustomersToCsv([
      {
        name: "Alice",
        email: "alice@acme.com",
        phone: null,
        company: "Acme, Inc.",
        notes: 'Said "hello"',
      },
    ]);

    expect(csv).toBe(
      'name,email,phone,company,notes\nAlice,alice@acme.com,,"Acme, Inc.","Said ""hello"""',
    );
  });
});
