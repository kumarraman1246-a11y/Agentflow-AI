"use client";

import {
  Activity,
  BookOpen,
  Bot,
  CheckSquare,
  CreditCard,
  FileText,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Plug,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

interface CommandItem {
  id: string;
  label: string;
  description: string;
  href: string;
  group: "Navigate" | "Quick Actions";
  icon: typeof LayoutDashboard;
}

const COMMAND_ITEMS: CommandItem[] = [
  {
    id: "nav-overview",
    label: "Workspace Overview",
    description: "KPIs, running workflows, and pending approvals",
    href: "/dashboard",
    group: "Navigate",
    icon: LayoutDashboard,
  },
  {
    id: "nav-chat",
    label: "AI Chat",
    description: "Converse with Gemini + Groq, voice input, and tools",
    href: "/dashboard/chat",
    group: "Navigate",
    icon: MessageSquare,
  },
  {
    id: "nav-customers",
    label: "Customers",
    description: "Manage CRM records and CSV import/export",
    href: "/customers",
    group: "Navigate",
    icon: Users,
  },
  {
    id: "nav-tasks",
    label: "Tasks",
    description: "Manage follow-up tasks and Kanban board",
    href: "/tasks",
    group: "Navigate",
    icon: CheckSquare,
  },
  {
    id: "nav-agents",
    label: "AI Agents",
    description: "Inspect LangGraph agent orchestration and tools",
    href: "/agents",
    group: "Navigate",
    icon: Bot,
  },
  {
    id: "nav-workflows",
    label: "Workflows",
    description: "Visual builder, templates, webhooks, and cron schedules",
    href: "/workflows",
    group: "Navigate",
    icon: Workflow,
  },
  {
    id: "nav-executions",
    label: "Monitoring",
    description: "Execution logs, retries, and node traces",
    href: "/executions",
    group: "Navigate",
    icon: Activity,
  },
  {
    id: "nav-documents",
    label: "Documents",
    description: "Upload PDF/DOCX/MD or import public URLs",
    href: "/documents",
    group: "Navigate",
    icon: FileText,
  },
  {
    id: "nav-integrations",
    label: "Integrations",
    description: "Gmail, Sheets, Slack, Discord, Telegram, GitHub, REST",
    href: "/integrations",
    group: "Navigate",
    icon: Plug,
  },
  {
    id: "nav-approvals",
    label: "Approvals",
    description: "Approve or reject sensitive tool executions",
    href: "/approvals",
    group: "Navigate",
    icon: ShieldCheck,
  },
  {
    id: "nav-developer",
    label: "API Keys & Webhooks",
    description: "Manage workspace API keys and inspect webhook logs",
    href: "/developer",
    group: "Navigate",
    icon: KeyRound,
  },
  {
    id: "nav-billing",
    label: "Usage & Billing",
    description: "Monitor AI tokens, workflow runs, storage & plans",
    href: "/billing",
    group: "Navigate",
    icon: CreditCard,
  },
  {
    id: "nav-audit",
    label: "Audit Logs",
    description: "Inspect security and workspace audit events",
    href: "/audit-logs",
    group: "Navigate",
    icon: ShieldAlert,
  },
  {
    id: "nav-settings",
    label: "Settings",
    description: "Manage workspace team, roles & profile",
    href: "/settings",
    group: "Navigate",
    icon: Settings,
  },
  {
    id: "nav-docs",
    label: "Documentation",
    description: "Guides for AI Chat, Agents, Tools & Workflows",
    href: "/docs",
    group: "Navigate",
    icon: BookOpen,
  },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((cur) => !cur);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ITEMS;
    return COMMAND_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }, [query]);

  function navigateTo(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-8 items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 sm:inline-flex"
        title="Open Command Palette (Ctrl+K)"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Quick jump...</span>
        <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/40 px-4 pt-20 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-zinc-100 px-3.5 py-2.5">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered[0]) {
                    navigateTo(filtered[0].href);
                  }
                }}
                placeholder="Jump to page or feature..."
                className="flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
              />
              <kbd className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] text-zinc-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-zinc-500">
                  No matching pages found.
                </p>
              ) : (
                filtered.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.href)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-zinc-100"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-zinc-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-900">
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
