"use client";

import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Mail, Users } from "lucide-react";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface HumanReadableOutputProps {
  output?: unknown;
  error?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatScalar(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? "None" : `${value.length} item(s)`;
  }
  if (isRecord(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return "No input fields provided";
    return entries
      .map(([k, v]) => `${formatLabel(k)}: ${formatScalar(v)}`)
      .join(" · ");
  }
  return JSON.stringify(value);
}

const HIDDEN_INTERNAL_KEYS = new Set(["threadId", "toolCallId"]);

function formatFriendlyErrorMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        const messages = parsed
          .map((item) =>
            isRecord(item) && typeof item.message === "string"
              ? item.message
              : null,
          )
          .filter((m): m is string => Boolean(m));
        if (messages.length > 0) {
          return messages.join(" ");
        }
      }
    } catch {
      // Fall back to the raw string if not JSON.
    }
  }
  return rawMessage;
}

export function HumanReadableOutput({
  output,
  error,
}: HumanReadableOutputProps) {
  const [showRaw, setShowRaw] = useState(false);

  if (error !== undefined && error !== null) {
    const errObj = isRecord(error) ? error : null;
    const rawMessage =
      (errObj && typeof errObj.message === "string" && errObj.message) ||
      (typeof error === "string" ? error : "Step execution failed.");
    const message = formatFriendlyErrorMessage(rawMessage);
    const category =
      errObj && typeof errObj.category === "string"
        ? errObj.category
        : errObj && typeof errObj.code === "string"
          ? errObj.code
          : null;

    return (
      <div className="mt-1.5 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-900">
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-medium text-red-900">{message}</p>
            {category && (
              <span className="inline-block rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-700">
                {formatLabel(category)}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (output === undefined || output === null) {
    return null;
  }

  const record = isRecord(output) ? output : null;

  return (
    <div className="mt-1.5 space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800">
      {/* 1. AI Agent Response */}
      {record && typeof record.finalResponse === "string" && record.finalResponse.trim() ? (
        <div className="prose prose-xs max-w-none text-slate-800">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {record.finalResponse}
          </ReactMarkdown>
        </div>
      ) : record &&
        typeof record.subject === "string" &&
        typeof record.body === "string" ? (
        /* 2. Email Generator Card */
        <div className="space-y-1.5 rounded border border-slate-200 bg-white p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Mail className="h-3.5 w-3.5 text-indigo-600" />
              {record.subject}
            </span>
            {typeof record.tone === "string" && (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 capitalize">
                {record.tone}
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap text-slate-700">{record.body}</p>
        </div>
      ) : record && Array.isArray(record.customers) ? (
        /* 3. Customer Search / List */
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <Users className="h-3.5 w-3.5 text-slate-500" />
            <span>
              Found {record.customers.length} customer
              {record.customers.length === 1 ? "" : "s"}
            </span>
          </div>
          {record.customers.length > 0 && (
            <ul className="space-y-1">
              {record.customers.slice(0, 5).map((cust, idx) => {
                const c = isRecord(cust) ? cust : {};
                return (
                  <li
                    key={String(c.id ?? idx)}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1.5"
                  >
                    <span className="font-medium text-slate-900">
                      {String(c.name ?? "Customer")}
                    </span>
                    {typeof c.email === "string" && c.email && (
                      <span className="ml-2 text-slate-500">{c.email}</span>
                    )}
                    {typeof c.company === "string" && c.company && (
                      <span className="ml-2 text-slate-500">· {c.company}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : record && typeof record.title === "string" && typeof record.priority === "string" ? (
        /* 4. Task Created Card */
        <div className="flex items-center justify-between gap-2 rounded border border-emerald-200 bg-white p-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span className="font-medium text-slate-900">{record.title}</span>
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 capitalize">
            {record.priority} priority
          </span>
        </div>
      ) : record ? (
        /* 5. Generic Key-Value Summary */
        <dl className="grid gap-1.5 sm:grid-cols-2">
          {Object.entries(record)
            .filter(([key]) => !HIDDEN_INTERNAL_KEYS.has(key))
            .map(([key, val]) => (
              <div key={key} className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                  {formatLabel(key)}
                </dt>
                <dd className="break-words text-slate-800">
                  {formatScalar(val)}
                </dd>
              </div>
            ))}
        </dl>
      ) : (
        <p className="text-slate-800">{formatScalar(output)}</p>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-slate-800"
        >
          {showRaw ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
          {showRaw ? "Hide technical details" : "Show technical details"}
        </button>
        {showRaw && (
          <pre className="mt-1 max-h-36 overflow-auto rounded border bg-white p-2 font-mono text-[10px] text-slate-600">
            {JSON.stringify(output, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
