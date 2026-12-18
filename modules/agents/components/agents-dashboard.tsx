"use client";

import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSearch,
  Globe,
  Mail,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { fetchApprovals } from "@/modules/integrations/store/approvals.slice";

interface RegisteredToolInfo {
  name: string;
  label: string;
  description: string;
  category: "Customers & Data" | "Documents & Web" | "Communication" | "Tasks";
  approvalPolicy: "auto" | "approval_required";
  icon: typeof Bot;
}

const REGISTERED_TOOLS: RegisteredToolInfo[] = [
  {
    name: "customer_search",
    label: "Customer Search",
    description:
      "Find customer profiles by name, email, company, or status in your workspace.",
    category: "Customers & Data",
    approvalPolicy: "auto",
    icon: Users,
  },
  {
    name: "customer_analyzer",
    label: "Customer Insights",
    description:
      "Review customer activity, account health, and task history to highlight key insights.",
    category: "Customers & Data",
    approvalPolicy: "auto",
    icon: UserCheck,
  },
  {
    name: "customer_creator",
    label: "Customer Creator",
    description:
      "Add new customer profiles with contact details and notes to your workspace.",
    category: "Customers & Data",
    approvalPolicy: "approval_required",
    icon: UserPlus,
  },
  {
    name: "database_reader",
    label: "Workspace Data Reader",
    description:
      "Look up saved workspace records safely with built-in access controls.",
    category: "Customers & Data",
    approvalPolicy: "auto",
    icon: Database,
  },
  {
    name: "document_search",
    label: "Document Search",
    description:
      "Search your uploaded PDFs, docs, and guides to find accurate answers fast.",
    category: "Documents & Web",
    approvalPolicy: "auto",
    icon: FileSearch,
  },
  {
    name: "web_fetch",
    label: "Web Page Reader",
    description:
      "Read public web pages, articles, and RSS feeds to summarize or extract information.",
    category: "Documents & Web",
    approvalPolicy: "auto",
    icon: Globe,
  },
  {
    name: "task_creator",
    label: "Task Creator",
    description:
      "Create and assign follow-up tasks linked to customers and team workflows.",
    category: "Tasks",
    approvalPolicy: "approval_required",
    icon: CheckCircle2,
  },
  {
    name: "email_generator",
    label: "Email Assistant",
    description:
      "Draft and send customer emails through your connected email account.",
    category: "Communication",
    approvalPolicy: "approval_required",
    icon: Mail,
  },
];

const TOOLS_PER_PAGE = 6;

const AGENT_LIFECYCLE = [
  {
    step: "1. Understand",
    detail: "Reviews your request and selects the most helpful tools.",
  },
  {
    step: "2. Check Permissions",
    detail: "Ensures every action follows your workspace safety rules.",
  },
  {
    step: "3. Take Action",
    detail: "Runs safe lookups automatically or asks for your approval first.",
  },
  {
    step: "4. Verify Results",
    detail: "Double-checks the outcome before sharing the final answer.",
  },
];

export function AgentsDashboard() {
  const dispatch = useAppDispatch();
  const approvals = useAppSelector((state) => state.approvals.items);
  const approvalsLoading = useAppSelector((state) => state.approvals.loading);
  const [page, setPage] = useState(0);

  const totalPages = Math.ceil(REGISTERED_TOOLS.length / TOOLS_PER_PAGE);
  const visibleTools = REGISTERED_TOOLS.slice(
    page * TOOLS_PER_PAGE,
    (page + 1) * TOOLS_PER_PAGE,
  );

  useEffect(() => {
    void dispatch(fetchApprovals());
  }, [dispatch]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            AI Agents
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Smart assistants that look up information, run business actions,
            and ask for your approval before making important changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/chat"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Open AI Chat
          </Link>
          <Link
            href="/workflows"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <Workflow className="h-3.5 w-3.5" />
            Build Agent Workflow
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>AI Assistant Status</span>
              <Bot className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="mt-2 text-lg font-semibold text-zinc-900">
              Active &amp; Ready
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Conversation history saved automatically
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>Available Business Tools</span>
              <ShieldCheck className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="mt-2 text-lg font-semibold text-zinc-900">
              {REGISTERED_TOOLS.length} Active Tools
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Customers, Documents, Tasks &amp; Email
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>Pending Approvals</span>
              <ShieldAlert className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 text-lg font-semibold text-zinc-900">
              {approvalsLoading ? <Loader size="sm" /> : approvals.length}
            </div>
            <Link
              href="/approvals"
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-zinc-700 hover:text-zinc-900"
            >
              Review inbox <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* How It Works */}
      <Card>
        <CardHeader>
          <CardTitle>How Your AI Assistant Works</CardTitle>
          <CardDescription>
            Every request follows a clear, reliable 4-step process before any
            action is taken.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {AGENT_LIFECYCLE.map((item) => (
              <div
                key={item.step}
                className="rounded-md border border-zinc-200 bg-zinc-50/60 p-3.5"
              >
                <p className="text-xs font-semibold text-zinc-900">
                  {item.step}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Available Tools Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">
            Available Tools ({REGISTERED_TOOLS.length})
          </h2>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Previous tools"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Next tools"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Card key={tool.name} className="flex flex-col justify-between">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-700">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge
                      variant={
                        tool.approvalPolicy === "approval_required"
                          ? "warning"
                          : "success"
                      }
                    >
                      {tool.approvalPolicy === "approval_required"
                        ? "Requires Approval"
                        : "Automatic"}
                    </Badge>
                  </div>

                  <h3 className="mt-3 text-sm font-semibold text-zinc-900">
                    {tool.label}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                    {tool.description}
                  </p>
                </CardContent>
                <div className="border-t border-zinc-100 px-5 py-2.5 text-[11px] font-medium text-zinc-500">
                  Category: {tool.category}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
