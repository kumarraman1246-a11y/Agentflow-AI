"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  History,
  Play,
  Save,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Loader } from "@/components/ui/loader";

import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import type {
  EditorValidationState,
  WorkflowMetadataState,
} from "@/modules/workflows/editor/types/editor.types";

interface WorkflowToolbarProps {
  metadata: WorkflowMetadataState;
  isDirty: boolean;
  isSaving: boolean;
  isTesting: boolean;
  isExecuting: boolean;
  validation: EditorValidationState;
  onUpdateMetadata: (updates: Partial<WorkflowMetadataState>) => void;
  onValidate: () => void;
  onSave: () => void;
  onOpenTest: () => void;
  onOpenExecute: () => void;
  onOpenHistory?: () => void;
  onOpenGenerate?: () => void;
}

export function WorkflowToolbar({
  metadata,
  isDirty,
  isSaving,
  isTesting,
  isExecuting,
  validation,
  onUpdateMetadata,
  onValidate,
  onSave,
  onOpenTest,
  onOpenExecute,
  onOpenHistory,
  onOpenGenerate,
}: WorkflowToolbarProps) {
  const errorCount = validation.errors.length;

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 py-2 sm:px-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
        <Link
          href="/workflows"
          className="inline-flex h-8 items-center gap-1 rounded-md border border-zinc-200 px-2.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Workflows</span>
        </Link>

        <input
          type="text"
          value={metadata.name}
          onChange={(e) => onUpdateMetadata({ name: e.target.value })}
          aria-label="Workflow name"
          className="w-36 rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-zinc-900 hover:border-zinc-200 focus:border-zinc-400 focus:outline-none sm:w-44 xl:w-56"
        />

        <select
          value={metadata.status}
          onChange={(e) =>
            onUpdateMetadata({
              status: e.target.value as WorkflowDefinition["status"],
            })
          }
          aria-label="Workflow status"
          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
        >
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>

        <span className="text-xs text-slate-400">v{metadata.version}</span>

        {isDirty && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
            Unsaved
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onValidate}
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            errorCount > 0
              ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          }`}
        >
          {errorCount > 0 ? (
            <>
              <AlertTriangle className="h-3.5 w-3.5" />
              {errorCount} Error{errorCount === 1 ? "" : "s"}
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Valid
            </>
          )}
        </button>

        {onOpenGenerate && (
          <button
            type="button"
            onClick={onOpenGenerate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generate with AI
          </button>
        )}

        {onOpenHistory && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5" />
            History
          </button>
        )}

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {isSaving ? <Loader size="xs" /> : <Save className="h-3.5 w-3.5" />}
          Save
        </button>

        <button
          type="button"
          onClick={onOpenTest}
          disabled={isTesting}
          className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
        >
          {isTesting ? <Loader size="xs" className="text-indigo-700" /> : <FlaskConical className="h-3.5 w-3.5" />}
          Test
        </button>

        <button
          type="button"
          onClick={onOpenExecute}
          disabled={isExecuting}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          {isExecuting ? <Loader size="xs" className="text-white" /> : <Play className="h-3.5 w-3.5" />}
          Execute
        </button>
      </div>
    </header>
  );
}
