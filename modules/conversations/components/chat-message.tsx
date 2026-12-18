"use client";

import { Check, Copy, Volume2, VolumeX } from "lucide-react";
import { isValidElement, useEffect, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
}

const TOOL_ID_PATTERN =
  /\b(?:customer_search|customer_analyzer|customer_creator|database_reader|document_search|web_fetch|task_creator|email_generator|slack_send_notification|discord_send_message|telegram_send_message|gmail_send_email|gmail_read_emails|sheets_read_range|sheets_append_row|sheets_update_range|custom_rest_request|custom_rest_list_endpoints|github_list_issues)\b/g;

function formatToolIdentifier(id: string): string {
  return id
    .split("_")
    .filter(Boolean)
    .map((word) => {
      const upper = word.toUpperCase();
      if (upper === "REST" || upper === "API" || upper === "AI") return upper;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function normalizeMarkdown(content: string) {
  return content
    .replace(/\\([*#_~`-])/g, "$1")
    .replace(/\\\./g, ".")
    .replace(TOOL_ID_PATTERN, (match) => formatToolIdentifier(match))
    .replace(/([^\n])\n(?=(?:\*\*)?Sr\.?\s*No\.?[:*])/gi, "$1\n\n")
    .replace(
      /([^\n])\n(?=(?:\*\*)?(?:From|To|Cc|Subject|Received At|Content|Body|Snippet|ID|Thread ID|Title|Priority|Status|Description|Due Date|Email|Phone|Company)\s*:)/gi,
      "$1  \n",
    );
}

function extractTextContent(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return "";
}

export function ChatMessage({ role, content }: ChatMessageProps) {
  const isUser = role === "user";
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (speaking && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speaking]);

  function handleCopy() {
    if (typeof navigator === "undefined") return;
    void navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function handleSpeak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      content.replace(/[#*_`>]/g, " ").trim(),
    );
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${
          isUser
            ? "bg-blue-600 text-white"
            : "border border-gray-200 bg-white text-gray-800"
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-3 text-xs font-semibold opacity-70">
          <span>{isUser ? "You" : "AgentFlow AI"}</span>
          {!isUser && content.trim().length > 0 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleSpeak}
                title={speaking ? "Stop reading" : "Read aloud"}
                aria-label={speaking ? "Stop reading" : "Read aloud"}
                className="rounded p-1 hover:bg-zinc-100"
              >
                {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy Markdown"
                aria-label="Copy Markdown"
                className="rounded p-1 hover:bg-zinc-100"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>

        <div className="prose prose-sm max-w-none break-words prose-headings:font-semibold prose-headings:text-gray-900 prose-p:my-2 prose-p:leading-6 prose-strong:font-semibold prose-ul:my-2 prose-ol:my-2 prose-li:my-1 prose-a:text-blue-600 prose-a:underline prose-pre:overflow-x-auto">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                p: ({ children }) => {
                  const text = extractTextContent(children).trim();
                  const isSubsequentRecord =
                    /^Sr\.?\s*No\.?:/i.test(text) &&
                    !/^Sr\.?\s*No\.?:\s*1\b/i.test(text);

                  return (
                    <p className={isSubsequentRecord ? "!mt-6" : undefined}>
                      {children}
                    </p>
                  );
                },
              }}
            >
                {normalizeMarkdown(content)}
            </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}