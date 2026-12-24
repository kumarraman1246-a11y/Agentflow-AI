import { NextResponse } from "next/server";
import { verifySession } from "@/lib/security/session";
import { parseSpreadsheetBuffer } from "@/modules/knowledge-base/parsers/xlsx.parser";

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { success: false, error: "Multipart form-data payload is required." },
        { status: 400 },
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Spreadsheet file is required." },
        { status: 400 },
      );
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".xls")) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Legacy .xls files are not supported. Please save as .xlsx or .csv and upload again.",
        },
        { status: 400 },
      );
    }

    if (!lowerName.endsWith(".xlsx") && !lowerName.endsWith(".csv")) {
      return NextResponse.json(
        {
          success: false,
          error: "Only .xlsx and .csv spreadsheet files are supported.",
        },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { success: false, error: "Spreadsheet file is empty." },
        { status: 400 },
      );
    }

    if (file.size > MAX_SPREADSHEET_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Spreadsheet file must be 5 MB or smaller.",
        },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseSpreadsheetBuffer(buffer, file.name);

    return NextResponse.json({
      success: true,
      ...parsed,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to parse spreadsheet.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 },
    );
  }
}
