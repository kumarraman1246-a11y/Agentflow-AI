"use client";

import { Code2, ListChecks, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

export interface FriendlyInputFieldHint {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "number" | "textarea" | "select";
  options?: string[];
  autoFilled?: boolean;
}

export interface VariableSuggestion {
  label: string;
  token: string;
}

interface FriendlyInputBuilderProps {
  title: string;
  description?: string;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  fieldHints?: FriendlyInputFieldHint[];
  variableSuggestions?: VariableSuggestion[];
  allowAddCustom?: boolean;
  onJsonValidityChange?: (valid: boolean) => void;
}

export function humanizeFieldLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function parseFriendlyScalar(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  return raw;
}

function formatValueForInput(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

export function FriendlyInputBuilder({
  title,
  description,
  value,
  onChange,
  fieldHints = [],
  variableSuggestions = [],
  allowAddCustom = true,
  onJsonValidityChange,
}: FriendlyInputBuilderProps) {
  const [mode, setMode] = useState<"form" | "json">("form");
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(value ?? {}, null, 2),
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [showAutoFilled, setShowAutoFilled] = useState(false);
  const [newFieldKey, setNewFieldKey] = useState("");
  const [newFieldValue, setNewFieldValue] = useState("");

  const primaryHints = fieldHints.filter((f) => !f.autoFilled);
  const autoFilledHints = fieldHints.filter((f) => f.autoFilled);
  const hintedKeys = new Set(fieldHints.map((f) => f.key));
  const extraEntries = Object.entries(value ?? {}).filter(
    ([key]) => !hintedKeys.has(key),
  );

  function switchMode(nextMode: "form" | "json") {
    if (nextMode === "json") {
      setJsonText(JSON.stringify(value ?? {}, null, 2));
      setJsonError(null);
      onJsonValidityChange?.(true);
    }
    setMode(nextMode);
  }

  function updateField(key: string, nextVal: unknown) {
    onChange({
      ...(value ?? {}),
      [key]: nextVal,
    });
  }

  function removeField(key: string) {
    const next = { ...(value ?? {}) };
    delete next[key];
    onChange(next);
  }

  function handleAddCustomField() {
    const cleanKey = newFieldKey.trim();
    if (!cleanKey) return;
    updateField(cleanKey, parseFriendlyScalar(newFieldValue));
    setNewFieldKey("");
    setNewFieldValue("");
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-xs font-medium text-slate-700">{title}</label>
          {description && (
            <p className="text-[11px] text-slate-500">{description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => switchMode(mode === "form" ? "json" : "form")}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          {mode === "form" ? (
            <>
              <Code2 className="h-3 w-3" />
              Advanced JSON
            </>
          ) : (
            <>
              <ListChecks className="h-3 w-3" />
              Simple Form
            </>
          )}
        </button>
      </div>

      {mode === "json" ? (
        <div className="space-y-1">
          <textarea
            rows={5}
            value={jsonText}
            onChange={(e) => {
              const raw = e.target.value;
              setJsonText(raw);
              try {
                const parsed = JSON.parse(raw) as unknown;
                if (
                  typeof parsed !== "object" ||
                  parsed === null ||
                  Array.isArray(parsed)
                ) {
                  setJsonError("Must be a JSON object.");
                  onJsonValidityChange?.(false);
                  return;
                }
                setJsonError(null);
                onJsonValidityChange?.(true);
                onChange(parsed as Record<string, unknown>);
              } catch {
                setJsonError("Invalid JSON syntax.");
                onJsonValidityChange?.(false);
              }
            }}
            className="w-full rounded-md border px-3 py-2 font-mono text-xs"
          />
          {jsonError && <p className="text-[11px] text-red-600">{jsonError}</p>}
        </div>
      ) : (
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          {primaryHints.map((hint) => {
            const currentVal = value?.[hint.key];
            return (
              <div key={hint.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-medium text-slate-700">
                    {hint.label}
                  </label>
                  {variableSuggestions.length > 0 &&
                    hint.type !== "select" &&
                    hint.type !== "number" && (
                      <select
                        value=""
                        aria-label={`Insert data into ${hint.label}`}
                        onChange={(e) => {
                          if (e.target.value) {
                            updateField(hint.key, e.target.value);
                          }
                        }}
                        className="max-w-[160px] rounded border border-indigo-200 bg-indigo-50/70 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 outline-none hover:bg-indigo-100"
                      >
                        <option value="">+ Use previous data...</option>
                        {variableSuggestions.map((s) => (
                          <option key={s.token} value={s.token}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    )}
                </div>
                {hint.type === "select" && hint.options ? (
                  <select
                    value={formatValueForInput(currentVal)}
                    onChange={(e) => updateField(hint.key, e.target.value)}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="">Select {hint.label.toLowerCase()}...</option>
                    {hint.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {humanizeFieldLabel(opt)}
                      </option>
                    ))}
                  </select>
                ) : hint.type === "textarea" ? (
                  <textarea
                    rows={3}
                    value={formatValueForInput(currentVal)}
                    onChange={(e) => updateField(hint.key, e.target.value)}
                    placeholder={hint.placeholder}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                ) : (
                  <input
                    type={hint.type === "number" ? "number" : "text"}
                    value={formatValueForInput(currentVal)}
                    onChange={(e) =>
                      updateField(
                        hint.key,
                        hint.type === "number"
                          ? e.target.value === ""
                            ? ""
                            : Number(e.target.value)
                          : e.target.value,
                      )
                    }
                    placeholder={hint.placeholder}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                )}
              </div>
            );
          })}

          {autoFilledHints.length > 0 && (
            <div className="rounded-md border border-indigo-100 bg-indigo-50/50 p-2">
              <button
                type="button"
                onClick={() => setShowAutoFilled((prev) => !prev)}
                className="flex w-full items-center justify-between text-left text-[11px] font-medium text-indigo-800"
              >
                <span>
                  Auto-filled by AI ({autoFilledHints.length} field
                  {autoFilledHints.length === 1 ? "" : "s"})
                </span>
                <span className="text-[10px] text-indigo-600 underline">
                  {showAutoFilled ? "Hide" : "Customize"}
                </span>
              </button>

              {showAutoFilled && (
                <div className="mt-2 space-y-2 border-t border-indigo-100 pt-2">
                  {autoFilledHints.map((hint) => {
                    const currentVal = value?.[hint.key];
                    return (
                      <div key={hint.key} className="space-y-1">
                        <label className="block text-[11px] font-medium text-slate-700">
                          {hint.label}
                        </label>
                        {hint.type === "textarea" ? (
                          <textarea
                            rows={3}
                            value={formatValueForInput(currentVal)}
                            onChange={(e) =>
                              updateField(hint.key, e.target.value)
                            }
                            placeholder={hint.placeholder}
                            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        ) : (
                          <input
                            type="text"
                            value={formatValueForInput(currentVal)}
                            onChange={(e) =>
                              updateField(hint.key, e.target.value)
                            }
                            placeholder={hint.placeholder}
                            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {extraEntries.map(([key, val]) => (
            <div key={key} className="flex items-end gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <label className="block text-[11px] font-medium text-slate-700">
                  {humanizeFieldLabel(key)}
                </label>
                <input
                  type="text"
                  value={formatValueForInput(val)}
                  onChange={(e) =>
                    updateField(key, parseFriendlyScalar(e.target.value))
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <button
                type="button"
                onClick={() => removeField(key)}
                title={`Remove ${key}`}
                className="mb-0.5 rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {fieldHints.length === 0 && extraEntries.length === 0 && (
            <p className="text-[11px] text-slate-500">
              No fields added yet. Add any information your workflow needs below
              (optional).
            </p>
          )}

          {allowAddCustom && (
            <div
              className="border-t border-slate-200 pt-2.5"
              onBlur={(e) => {
                if (
                  !e.currentTarget.contains(e.relatedTarget as Node | null) &&
                  newFieldKey.trim() &&
                  newFieldValue.trim()
                ) {
                  handleAddCustomField();
                }
              }}
            >
              <p className="mb-1.5 text-[11px] font-medium text-slate-600">
                Add Field
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={newFieldKey}
                  onChange={(e) => setNewFieldKey(e.target.value)}
                  placeholder="Field name (e.g. customerName)"
                  className="min-w-[130px] flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={newFieldValue}
                  onChange={(e) => setNewFieldValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomField();
                    }
                  }}
                  placeholder="Value (e.g. John Doe)"
                  className="min-w-[130px] flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomField}
                  disabled={!newFieldKey.trim()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
