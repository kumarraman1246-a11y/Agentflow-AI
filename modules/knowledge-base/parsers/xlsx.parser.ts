import { Readable } from "node:stream";
import ExcelJS from "exceljs";
import type { ExtractedDocument } from "@/modules/knowledge-base/types/document.types";

export type SpreadsheetCellValue = string | number | boolean;

export interface ParsedSpreadsheetSheet {
  name: string;
  headers: string[];
  rows: Array<Array<SpreadsheetCellValue>>;
  totalRows: number;
}

export interface ParsedSpreadsheetResult {
  fileName: string;
  sheets: ParsedSpreadsheetSheet[];
  summary: string;
  promptContext: string;
}

const MAX_PROMPT_ROWS_PER_SHEET = 200;
const MAX_PROMPT_CONTEXT_CHARS = 30000;

function normalizeCellValue(raw: ExcelJS.CellValue): SpreadsheetCellValue {
  if (raw === null || raw === undefined) {
    return "";
  }
  if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
    return raw;
  }
  if (raw instanceof Date) {
    return raw.toISOString();
  }
  if (typeof raw === "object") {
    if ("result" in raw && raw.result !== undefined) {
      return normalizeCellValue(raw.result as ExcelJS.CellValue);
    }
    if ("text" in raw && typeof raw.text === "string") {
      return raw.text;
    }
    if ("richText" in raw && Array.isArray(raw.richText)) {
      return raw.richText.map((part) => part.text ?? "").join("");
    }
    if ("hyperlink" in raw && typeof raw.hyperlink === "string") {
      return raw.hyperlink;
    }
  }
  return String(raw);
}

function formatMarkdownTable(
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
): string {
  const safeHeaders = headers.map((h) => String(h).replace(/\|/g, "\\|"));
  const headerLine = `| ${safeHeaders.join(" | ")} |`;
  const dividerLine = `| ${safeHeaders.map(() => "---").join(" | ")} |`;
  const bodyLines = rows.map(
    (row) =>
      `| ${safeHeaders
        .map((_, idx) => {
          const text = String(row[idx] ?? "")
            .replace(/\|/g, "\\|")
            .replace(/\r?\n/g, " ");
          return text.length > 220 ? `${text.slice(0, 217)}...` : text;
        })
        .join(" | ")} |`,
  );
  return [headerLine, dividerLine, ...bodyLines].join("\n");
}

async function loadWorkbook(buffer: Buffer, fileName: string): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".csv")) {
    await workbook.csv.read(Readable.from(buffer));
  } else {
    // ExcelJS expects a Node Buffer / ArrayBuffer.
    await workbook.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]);
  }

  return workbook;
}

/**
 * Parses an `.xlsx` or `.csv` buffer into structured sheets and an AI-ready prompt context.
 */
export async function parseSpreadsheetBuffer(
  buffer: Buffer,
  fileName: string,
): Promise<ParsedSpreadsheetResult> {
  const workbook = await loadWorkbook(buffer, fileName);
  const sheets: ParsedSpreadsheetSheet[] = [];

  workbook.eachSheet((worksheet) => {
    const rawRows: Array<Array<SpreadsheetCellValue>> = [];

    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const normalized: Array<SpreadsheetCellValue> = [];
      let maxCol = 0;

      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        maxCol = Math.max(maxCol, colNumber);
        const isMergedSlave =
          cell.isMerged && cell.master && cell.master.address !== cell.address;
        normalized[colNumber - 1] = isMergedSlave
          ? ""
          : normalizeCellValue(cell.value);
      });

      for (let i = 0; i < maxCol; i += 1) {
        if (normalized[i] === undefined) {
          normalized[i] = "";
        }
      }

      if (normalized.some((v) => String(v).trim() !== "")) {
        rawRows.push(normalized);
      }
    });

    if (rawRows.length === 0) {
      return;
    }

    const colCount = Math.max(...rawRows.map((r) => r.length));
    const headerRow = rawRows[0].map((v) => String(v ?? "").trim());
    while (headerRow.length < colCount) {
      headerRow.push("");
    }

    const dataRows = rawRows.slice(1).map((row) => {
      const padded = [...row];
      while (padded.length < colCount) {
        padded.push("");
      }
      return padded;
    });

    sheets.push({
      name: worksheet.name || "Sheet1",
      headers: headerRow,
      rows: dataRows,
      totalRows: dataRows.length,
    });
  });

  if (sheets.length === 0) {
    throw new Error("The uploaded spreadsheet contains no readable rows.");
  }

  const totalRows = sheets.reduce((sum, s) => sum + s.totalRows, 0);
  const firstSheet = sheets[0];
  const summary =
    sheets.length === 1
      ? `${firstSheet.totalRows} rows × ${firstSheet.headers.length} cols`
      : `${sheets.length} sheets, ${totalRows} total rows`;

  const sections = sheets.map((sheet) => {
    const previewRows = sheet.rows.slice(0, MAX_PROMPT_ROWS_PER_SHEET);
    const truncatedNote =
      sheet.totalRows > previewRows.length
        ? `\n(Showing first ${previewRows.length} of ${sheet.totalRows} rows)`
        : "";
    const table = formatMarkdownTable(sheet.headers, previewRows);

    return [
      `### Sheet: ${sheet.name} (${sheet.totalRows} data rows, ${sheet.headers.length} columns)`,
      table + truncatedNote,
    ].join("\n");
  });

  const promptContext = sections.join("\n\n").slice(0, MAX_PROMPT_CONTEXT_CHARS);

  return {
    fileName,
    sheets,
    summary,
    promptContext,
  };
}

/**
 * Extracts normalized text pages from an `.xlsx` or `.csv` buffer for Knowledge Base RAG indexing.
 */
export async function parseXlsxBuffer(
  buffer: Buffer,
  fileName = "spreadsheet.xlsx",
  mimeType:
    | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    | "text/csv" = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
): Promise<ExtractedDocument> {
  const parsed = await parseSpreadsheetBuffer(buffer, fileName);

  const pages = parsed.sheets.map((sheet, index) => {
    const rowLines = sheet.rows.map((row, rowIdx) => {
      const pairs = sheet.headers.map(
        (header, colIdx) => `${header}: ${String(row[colIdx] ?? "")}`,
      );
      return `Row ${rowIdx + 1}: ${pairs.join(" | ")}`;
    });

    const text = [
      `Sheet: ${sheet.name}`,
      `Columns: ${sheet.headers.join(", ")}`,
      ...rowLines,
    ].join("\n");

    return {
      pageNumber: index + 1,
      text,
    };
  });

  return {
    mimeType,
    pageCount: pages.length,
    fullText: pages.map((p) => p.text).join("\n\n"),
    pages,
    metadata: {
      sheetCount: parsed.sheets.length,
      summary: parsed.summary,
    },
  };
}
