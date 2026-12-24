import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { ParsedSpreadsheetResult } from "./xlsx.parser";

interface CachedSpreadsheetPayload {
  userId: string;
  createdAt: number;
  data: ParsedSpreadsheetResult;
}

const CACHE_DIR = path.join(os.tmpdir(), "agentflow-spreadsheets");
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "");
}

export function saveCachedSpreadsheet(
  userId: string,
  data: ParsedSpreadsheetResult,
): string {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const id = `ss-${randomUUID().slice(0, 12)}`;
  const payload: CachedSpreadsheetPayload = {
    userId,
    createdAt: Date.now(),
    data,
  };
  fs.writeFileSync(
    path.join(CACHE_DIR, `${id}.json`),
    JSON.stringify(payload),
    "utf8",
  );
  return id;
}

export function loadCachedSpreadsheet(
  userId: string,
  spreadsheetFileId: string,
): ParsedSpreadsheetResult | null {
  const safeId = sanitizeId(spreadsheetFileId);
  if (!safeId) return null;

  const filePath = path.join(CACHE_DIR, `${safeId}.json`);
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as CachedSpreadsheetPayload;
    if (parsed.userId !== userId) {
      return null;
    }
    if (Date.now() - parsed.createdAt > MAX_AGE_MS) {
      fs.unlinkSync(filePath);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}
