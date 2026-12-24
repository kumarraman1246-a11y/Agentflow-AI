import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockVerifySession = vi.fn();

vi.mock("@/lib/security/session", () => ({
  verifySession: () => mockVerifySession(),
}));

import { POST } from "./route";

describe("POST /api/files/parse-spreadsheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockVerifySession.mockResolvedValueOnce(null);

    const res = await POST(
      new Request("http://localhost/api/files/parse-spreadsheet", {
        method: "POST",
      }),
    );

    expect(res.status).toBe(401);
  });

  it("returns 400 when a legacy .xls file is uploaded", async () => {
    mockVerifySession.mockResolvedValueOnce("user-1");

    const formData = new FormData();
    formData.append(
      "file",
      new File([new Uint8Array([1, 2, 3])], "legacy.xls", {
        type: "application/vnd.ms-excel",
      }),
    );

    const res = await POST(
      new Request("http://localhost/api/files/parse-spreadsheet", {
        method: "POST",
        body: formData,
      }),
    );

    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain(".xlsx or .csv");
  });

  it("returns 200 with parsed sheets for a valid .xlsx file", async () => {
    mockVerifySession.mockResolvedValueOnce("user-1");

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Customers");
    ws.addRow(["Company", "Plan"]);
    ws.addRow(["Acme Corp", "Pro"]);
    const buf = await wb.xlsx.writeBuffer();

    const formData = new FormData();
    formData.append(
      "file",
      new File([buf], "customers.xlsx", {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );

    const res = await POST(
      new Request("http://localhost/api/files/parse-spreadsheet", {
        method: "POST",
        body: formData,
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      summary: string;
      sheets: Array<{ name: string; rows: unknown[][] }>;
    };
    expect(json.success).toBe(true);
    expect(json.summary).toBe("1 rows × 2 cols");
    expect(json.sheets[0].name).toBe("Customers");
    expect(json.sheets[0].rows).toEqual([["Acme Corp", "Pro"]]);
  });
});
