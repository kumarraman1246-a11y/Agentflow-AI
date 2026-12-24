import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  parseSpreadsheetBuffer,
  parseXlsxBuffer,
} from "@/modules/knowledge-base/parsers/xlsx.parser";

async function createSampleWorkbookBuffer(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Leads");
  sheet.addRow(["Name", "Email", "Score"]);
  sheet.addRow(["Ada Lovelace", "ada@example.com", 95]);
  sheet.addRow(["Alan Turing", "alan@example.com", 88]);
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

describe("xlsx.parser", () => {
  it("parses an .xlsx workbook into structured sheets and prompt context", async () => {
    const buffer = await createSampleWorkbookBuffer();
    const parsed = await parseSpreadsheetBuffer(buffer, "leads.xlsx");

    expect(parsed.fileName).toBe("leads.xlsx");
    expect(parsed.summary).toBe("2 rows × 3 cols");
    expect(parsed.sheets).toHaveLength(1);
    expect(parsed.sheets[0].name).toBe("Leads");
    expect(parsed.sheets[0].headers).toEqual(["Name", "Email", "Score"]);
    expect(parsed.sheets[0].rows).toEqual([
      ["Ada Lovelace", "ada@example.com", 95],
      ["Alan Turing", "alan@example.com", 88],
    ]);
    expect(parsed.promptContext).toContain("| Name | Email | Score |");
    expect(parsed.promptContext).toContain("| Ada Lovelace | ada@example.com | 95 |");
  });

  it("extracts Knowledge Base pages from an .xlsx workbook", async () => {
    const buffer = await createSampleWorkbookBuffer();
    const extracted = await parseXlsxBuffer(buffer, "leads.xlsx");

    expect(extracted.pageCount).toBe(1);
    expect(extracted.fullText).toContain("Sheet: Leads");
    expect(extracted.fullText).toContain("Name: Ada Lovelace | Email: ada@example.com | Score: 95");
  });

  it("does not duplicate merged banner cell text across columns", async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Report");
    sheet.mergeCells("A1:C1");
    sheet.getCell("A1").value = "Report Banner";
    sheet.addRow(["ID", "Name", "Status"]);
    sheet.addRow(["TC-1", "Login", "PASSED"]);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());

    const parsed = await parseSpreadsheetBuffer(buffer, "merged.xlsx");
    expect(parsed.sheets[0].headers).toEqual(["Report Banner", "", ""]);
  });
});
