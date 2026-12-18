import { NextResponse } from "next/server";

import { verifySession } from "@/lib/security/session";
import {
  getMonitoringSummary,
  type MonitoringRange,
} from "@/modules/workflows/persistence/monitoring.service";

const VALID_RANGES = new Set<MonitoringRange>(["24h", "7d", "30d"]);

export async function GET(request: Request) {
  try {
    const userId = await verifySession();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const rawRange = (searchParams.get("range") ?? "7d") as MonitoringRange;
    const range: MonitoringRange = VALID_RANGES.has(rawRange) ? rawRange : "7d";

    const summary = await getMonitoringSummary(userId, range);

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error("Failed to fetch monitoring summary:", error);

    return NextResponse.json(
      { success: false, error: "Failed to fetch monitoring summary" },
      { status: 500 },
    );
  }
}
