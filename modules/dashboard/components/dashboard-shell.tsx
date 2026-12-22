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
  Menu,
  MessageSquare,
  Plug,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { LogoutButton } from "./logout-button";
import { NotificationBell } from "./notification-bell";

interface DashboardShellProps {
  children: ReactNode;
  user: {
    fullName: string;
    email: string;
  };
}

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}

const navigation: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
  { label: "AI Chat", href: "/dashboard/chat", icon: MessageSquare },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "AI Agents", href: "/agents", icon: Bot },
  { label: "Workflows", href: "/workflows", icon: Workflow },
  { label: "Monitoring", href: "/executions", icon: Activity },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Integrations", href: "/integrations", icon: Plug },
  { label: "Approvals", href: "/approvals", icon: ShieldCheck },
  { label: "API & Webhooks", href: "/developer", icon: KeyRound },
  { label: "Usage & Billing", href: "/billing", icon: CreditCard },
  { label: "Audit Logs", href: "/audit-logs", icon: ShieldAlert },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Documentation", href: "/docs", icon: BookOpen },
];

function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function getPageTitle(pathname: string): string {
  const matched = navigation.find((item) => isNavActive(pathname, item));
  if (matched) return matched.label;
  return "Workspace";
}

function NavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav
      className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      aria-label="Main navigation"
    >
      {navigation.map((item) => {
        const Icon = item.icon;
        const active = isNavActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
              active
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active ? "text-white" : "text-zinc-400",
              )}
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardShell({ children, user }: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const pageTitle = getPageTitle(pathname);
  const initials = (user.fullName || user.email || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 text-zinc-900">
      {/* Desktop Sidebar */}
      <aside className="hidden h-full w-60 shrink-0 flex-col border-r border-zinc-200 bg-white md:flex">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-zinc-100 px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-zinc-900">
              AgentFlow AI
            </p>
          </div>
        </div>

        <NavLinks pathname={pathname} />

        <div className="shrink-0 border-t border-zinc-100 p-3">
          <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-900">
                {user.fullName}
              </p>
              <p className="truncate text-[11px] text-zinc-500">{user.email}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col border-r border-zinc-200 bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-zinc-100 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-semibold tracking-tight text-zinc-900">
                  AgentFlow AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <NavLinks
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />

            <div className="shrink-0 border-t border-zinc-100 p-3">
              <div className="mb-2 flex items-center gap-2.5 px-2 py-1">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-zinc-900">
                    {user.fullName}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500">
                    {user.email}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h2 className="truncate text-sm font-semibold text-zinc-900">
              {pageTitle}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <CommandPalette />
            <NotificationBell />
            <span className="hidden text-xs text-zinc-500 sm:inline">
              {user.fullName}
            </span>
            <LogoutButton />
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
