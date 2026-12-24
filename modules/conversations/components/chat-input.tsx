"use client";

import {
  FileText,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Sparkles,
  UserCog,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AgentPersonaItem } from "@/modules/agents/store/personas.slice";

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const emptySubscribe = () => () => {};

function getSpeechSupported() {
  if (typeof window === "undefined") return false;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

const PROMPT_PRESETS = [
  {
    label: "Summarize Docs",
    prompt: "Search our knowledge base documents for ",
    tool: "document_search",
  },
  {
    label: "Analyze Customer",
    prompt: "Analyze customer profile and recent tasks for ",
    tool: "customer_analyzer",
  },
  {
    label: "Draft Email",
    prompt: "Draft a professional follow-up email to ",
    tool: "email_generator",
  },
  {
    label: "Fetch Web / RSS",
    prompt: "Fetch and summarize the key points from https://",
    tool: "web_fetch",
  },
  {
    label: "Run Workflow",
    prompt: "List my workflows or run ",
    tool: "workflow_trigger",
  },
  {
    label: "Sync Excel → Google Sheets",
    prompt:
      "Import all rows from the attached Excel/CSV file into my Google Sheet ID <spreadsheetId> at range Sheet1!A1",
    tool: "sheets_import_spreadsheet",
  },
] as const;

export const CHAT_TOOL_OPTIONS = [
  { value: "", label: "Auto (Let AI choose)" },
  { value: "workflow_list", label: "Workflows: List" },
  { value: "workflow_trigger", label: "Workflows: Run Workflow" },
  { value: "customer_search", label: "Customer Search" },
  { value: "customer_creator", label: "Customer Creator" },
  { value: "database_reader", label: "Database Reader (Tasks & Customers)" },
  { value: "document_search", label: "Document Search" },
  { value: "task_creator", label: "Task Creator" },
  { value: "email_generator", label: "Email Generator (Draft)" },
  { value: "customer_analyzer", label: "Customer Analyzer" },
  { value: "gmail_send_email", label: "Gmail: Send Email" },
  { value: "gmail_read_emails", label: "Gmail: Read Emails" },
  { value: "slack_send_notification", label: "Slack: Send Notification" },
  { value: "sheets_read_range", label: "Google Sheets: Read" },
  { value: "sheets_import_spreadsheet", label: "Google Sheets: Import Excel/CSV" },
  { value: "sheets_append_row", label: "Google Sheets: Append Row" },
  { value: "sheets_update_range", label: "Google Sheets: Update Range" },
  { value: "custom_rest_list_endpoints", label: "Custom REST: Discover Endpoints" },
  { value: "custom_rest_request", label: "Custom REST API" },
  { value: "discord_send_message", label: "Discord: Send Message" },
  { value: "telegram_send_message", label: "Telegram: Send Message" },
  { value: "github_list_issues", label: "GitHub: List Issues" },
  { value: "github_create_issue", label: "GitHub: Create Issue" },
  { value: "web_fetch", label: "Web / RSS Fetch (Public URL)" },
] as const;

interface ChatInputProps {
  onSend: (message: string, preferredTool?: string | null) => void;
  disabled?: boolean;
  personas?: AgentPersonaItem[];
  selectedPersonaId?: string;
  onSelectPersona?: (personaId: string) => void;
  onOpenNewPersona?: () => void;
}

export function ChatInput({
  onSend,
  disabled = false,
  personas = [],
  selectedPersonaId = "",
  onSelectPersona,
  onOpenNewPersona,
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [selectedTool, setSelectedTool] = useState<string>("");
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    content: string;
    meta?: string;
  } | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isListening, setIsListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechSupported,
    () => false,
  );
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function toggleVoiceInput() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) {
        setMessage((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith(".xls")) {
      toast.error("Legacy .xls is not supported. Please save as .xlsx or .csv.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".csv")) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Please attach a spreadsheet under 5 MB.");
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      setParsingFile(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/files/parse-spreadsheet", {
          method: "POST",
          body: formData,
        });
        const data = (await res.json()) as {
          success?: boolean;
          error?: string;
          fileName?: string;
          summary?: string;
          promptContext?: string;
        };

        if (!res.ok || !data.success || !data.promptContext) {
          toast.error(data.error ?? "Failed to parse spreadsheet.");
          return;
        }

        setAttachedFile({
          name: data.fileName ?? file.name,
          content: data.promptContext,
          meta: data.summary,
        });
      } catch {
        toast.error("Failed to parse spreadsheet.");
      } finally {
        setParsingFile(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      return;
    }

    if (file.size > 100 * 1024) {
      toast.error("Please attach a text file under 100 KB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      setAttachedFile({ name: file.name, content: text.slice(0, 15000) });
    } catch {
      toast.error("Failed to read attached file.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if ((!trimmedMessage && !attachedFile) || disabled) return;

    const finalPrompt = attachedFile
      ? `${trimmedMessage ? `${trimmedMessage}\n\n` : ""}Attached file (${attachedFile.name}):\n\`\`\`\n${attachedFile.content}\n\`\`\``
      : trimmedMessage;

    onSend(finalPrompt, selectedTool || null);
    setMessage("");
    setAttachedFile(null);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor="chat-tool-select"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600"
        >
          <Wrench className="h-3.5 w-3.5 text-zinc-400" />
          Tool:
        </label>
        <select
          id="chat-tool-select"
          value={selectedTool}
          onChange={(e) => setSelectedTool(e.target.value)}
          disabled={disabled}
          className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-100 disabled:opacity-60"
        >
          {CHAT_TOOL_OPTIONS.map((option) => (
            <option key={option.value || "auto"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {selectedTool && (
          <button
            type="button"
            onClick={() => setSelectedTool("")}
            className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
          >
            Reset to Auto
          </button>
        )}

        {onSelectPersona && (
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="chat-persona-select"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600"
            >
              <UserCog className="h-3.5 w-3.5 text-zinc-400" />
              Persona:
            </label>
            <select
              id="chat-persona-select"
              value={selectedPersonaId}
              onChange={(e) => onSelectPersona(e.target.value)}
              disabled={disabled}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-700 outline-none transition focus:border-blue-500 disabled:opacity-60"
            >
              <option value="">Default Assistant</option>
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {onOpenNewPersona && (
              <button
                type="button"
                onClick={onOpenNewPersona}
                title="Create custom persona"
                aria-label="Create custom persona"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
              >
                <Plus className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <Sparkles className="h-3 w-3 text-zinc-400" />
          {PROMPT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={disabled}
              onClick={() => {
                setMessage(preset.prompt);
                setSelectedTool(preset.tool);
              }}
              className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {attachedFile && (
        <div className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700">
          <FileText className="h-3.5 w-3.5 text-zinc-500" />
          <span className="max-w-xs truncate font-medium">
            {attachedFile.name}
          </span>
          {attachedFile.meta && (
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
              {attachedFile.meta}
            </span>
          )}
          <button
            type="button"
            onClick={() => setAttachedFile(null)}
            aria-label="Remove attached file"
            className="cursor-pointer rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.csv,.json,.log,.xlsx"
          className="hidden"
          onChange={(e) => void handleFileSelect(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || parsingFile}
          title="Attach Excel (.xlsx), CSV, or text file (.txt, .md, .json)"
          aria-label="Attach file"
          className="inline-flex h-12 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gray-300 bg-white text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-50"
        >
          <Paperclip className={`h-4 w-4 ${parsingFile ? "animate-pulse text-blue-600" : ""}`} />
        </button>
        {speechSupported && (
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={disabled}
            title={isListening ? "Stop listening" : "Voice input (Web Speech API)"}
            aria-label={isListening ? "Stop voice input" : "Start voice input"}
            className={`inline-flex h-12 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
              isListening
                ? "animate-pulse border-red-300 bg-red-50 text-red-600"
                : "border-gray-300 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            } disabled:opacity-50`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            selectedTool
              ? `Ask AgentFlow AI using ${selectedTool.replace(/_/g, " ")}...`
              : "Message AgentFlow AI..."
          }
          rows={1}
          disabled={disabled}
          className="max-h-40 min-h-12 flex-1 resize-y rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
        />

        <Button
          type="submit"
          disabled={disabled || (!message.trim() && !attachedFile)}
        >
          Send
        </Button>
      </div>
    </form>
  );
}
