"use client";

import {
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  FileText,
  MessageSquare,
  Plug,
  ShieldAlert,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { fetchApprovals } from "@/modules/integrations/store/approvals.slice";
import { fetchMonitoringSummaryOnly } from "@/modules/workflows/store/monitoring.slice";

const features = [
  {
    title: "AI Chat",
    description:
      "Converse with your workspace assistant, query documents, and trigger tools.",
    href: "/dashboard/chat",
    icon: MessageSquare,
  },
  {
    title: "AI Agents",
    description:
      "Inspect LangGraph agent orchestration, registered tools, and policies.",
    href: "/agents",
    icon: Bot,
  },
  {
    title: "Workflows",
    description:
      "Build, validate, dry-run, and execute visual multi-step automations.",
    href: "/workflows",
    icon: Workflow,
  },
  {
    title: "Monitoring",
    description:
      "Track execution runs, node logs, model token usage, and retries.",
    href: "/executions",
    icon: Activity,
  },
  {
    title: "Documents",
    description:
      "Upload PDF, DOCX, and Markdown files to search and ask AI questions.",
    href: "/documents",
    icon: FileText,
  },
  {
    title: "Integrations",
    description:
      "Connect Gmail, Google Sheets, Slack, and custom REST APIs securely.",
    href: "/integrations",
    icon: Plug,
  },
  {
    title: "Approvals",
    description:
      "Review and approve or reject sensitive actions paused for human review.",
    href: "/approvals",
    icon: ShieldCheck,
  },
];

export function DashboardOverview() {
  const dispatch = useAppDispatch();
  const summary = useAppSelector((state) => state.monitoring.summary);
  const approvals = useAppSelector((state) => state.approvals.items);
  const approvalsLoading = useAppSelector((state) => state.approvals.loading);

  useEffect(() => {
    void dispatch(fetchMonitoringSummaryOnly("7d"));
    void dispatch(fetchApprovals());
  }, [dispatch]);

  const metrics = summary
    ? {
        totalExecutions: summary.kpis.totalExecutions,
        successRate: summary.kpis.successRate,
        runningWorkflows: summary.kpis.runningWorkflows,
        pendingApprovals: approvals.length,
      }
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage AI agents, visual workflows, knowledge base documents, and
            approvals from one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/docs"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Documentation
          </Link>
          <Link
            href="/dashboard/chat"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            AI Chat
          </Link>
          <Link
            href="/workflows"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <Workflow className="h-3.5 w-3.5" />
            Workflows
          </Link>
        </div>
      </section>

      {/* Live Metrics Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>Executions (7d)</span>
              <Activity className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
              {metrics ? metrics.totalExecutions : <Skeleton className="h-8 w-16" />}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>Success Rate</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
              {metrics ? `${metrics.successRate.toFixed(0)}%` : <Skeleton className="h-8 w-16" />}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>Active Runs</span>
              <Workflow className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
              {metrics ? metrics.runningWorkflows : <Skeleton className="h-8 w-16" />}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>Pending Approvals</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
              {!approvalsLoading || metrics ? (metrics?.pendingApprovals ?? approvals.length) : <Skeleton className="h-8 w-16" />}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Platform Modules */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-900">
          Platform Modules
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.href}
                href={feature.href}
                className="group flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-zinc-300"
              >
                <div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors group-hover:bg-zinc-900 group-hover:text-white">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-zinc-900">
                    {feature.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                    {feature.description}
                  </p>
                </div>

                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-zinc-700 group-hover:text-zinc-900">
                  Open {feature.title}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
