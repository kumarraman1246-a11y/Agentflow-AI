"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Menu,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { AssetVisual } from "@/modules/landing/components/asset-visual";
import { DOC_SECTIONS, type DocSection } from "../data/docs-content";

export function DocsPortal() {
  const [activeId, setActiveId] = useState<string>(DOC_SECTIONS[0].id);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DOC_SECTIONS;
    return DOC_SECTIONS.filter(
      (section) =>
        section.title.toLowerCase().includes(q) ||
        section.summary.toLowerCase().includes(q) ||
        section.category.toLowerCase().includes(q) ||
        section.paragraphs.some(
          (p) =>
            p.heading.toLowerCase().includes(q) ||
            p.body.some((b) => b.toLowerCase().includes(q)),
        ) ||
        section.tools?.some(
          (t) =>
            t.label.toLowerCase().includes(q) ||
            t.purpose.toLowerCase().includes(q),
        ),
    );
  }, [searchQuery]);

  const activeSection: DocSection =
    DOC_SECTIONS.find((s) => s.id === activeId) ?? DOC_SECTIONS[0];

  const activeIndex = DOC_SECTIONS.findIndex((s) => s.id === activeSection.id);
  const prevSection = activeIndex > 0 ? DOC_SECTIONS[activeIndex - 1] : null;
  const nextSection =
    activeIndex < DOC_SECTIONS.length - 1
      ? DOC_SECTIONS[activeIndex + 1]
      : null;

  const categories = useMemo(() => {
    const map = new Map<string, DocSection[]>();
    for (const section of filteredSections) {
      const list = map.get(section.category) ?? [];
      list.push(section);
      map.set(section.category, list);
    }
    return Array.from(map.entries());
  }, [filteredSections]);

  function selectSection(id: string) {
    setActiveId(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle documentation menu"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-50 lg:hidden"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
            <Link href="/" className="flex items-center gap-2 text-zinc-900">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm font-semibold tracking-tight">
                AgentFlow AI
              </span>
            </Link>
            <span className="hidden text-zinc-300 sm:inline">/</span>
            <span className="hidden items-center gap-1.5 text-xs font-medium text-zinc-600 sm:inline-flex">
              <BookOpen className="h-3.5 w-3.5" />
              Documentation
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden h-8 items-center rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 sm:inline-flex"
            >
              Home
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center rounded-md bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12">
        {/* Left Sidebar */}
        <aside
          className={cn(
            "lg:col-span-3",
            mobileNavOpen ? "block" : "hidden lg:block",
          )}
        >
          <div className="sticky top-20 space-y-4 rounded-xl border border-zinc-200 bg-white p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documentation..."
                aria-label="Search documentation"
                className="h-8 w-full rounded-md border border-zinc-200 bg-zinc-50 pr-3 pl-8 text-xs text-zinc-900 outline-none focus:border-zinc-400 focus:bg-white"
              />
            </div>

            <nav className="space-y-4" aria-label="Documentation sections">
              {categories.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-500">
                  No matching topics found.
                </p>
              ) : (
                categories.map(([category, items]) => (
                  <div key={category}>
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      {category}
                    </p>
                    <ul className="mt-1.5 space-y-0.5">
                      {items.map((item) => {
                        const active = item.id === activeSection.id;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => selectSection(item.id)}
                              className={cn(
                                "flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                                active
                                  ? "bg-zinc-900 text-white"
                                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
                              )}
                            >
                              <span className="truncate">{item.title}</span>
                              {active && (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-6">
          <article className="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
            <div className="border-b border-zinc-100 pb-5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {activeSection.category}
              </span>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900">
                {activeSection.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {activeSection.summary}
              </p>
            </div>

            {activeSection.id === "introduction" && (
              <div className="mt-6">
                <AssetVisual
                  src="/assets/docs-architecture-banner.png"
                  alt="AgentFlow AI platform overview: Web Workspace, AI Agents & Tools, Background Queue, and Cloud Storage"
                  width={1400}
                  height={700}
                  fallback={
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Platform Capabilities Overview
                      </p>
                      <div className="mt-3 grid gap-2 text-center text-xs sm:grid-cols-4">
                        {[
                          "Unified Workspace",
                          "Autonomous AI Agents",
                          "Background Workflows",
                          "Secure Data & Approvals",
                        ].map((layer) => (
                          <div
                            key={layer}
                            className="rounded-md border border-zinc-200 bg-white px-3 py-2 font-medium text-zinc-800"
                          >
                            {layer}
                          </div>
                        ))}
                      </div>
                    </div>
                  }
                />
              </div>
            )}

            <div className="mt-6 space-y-8">
              {activeSection.paragraphs.map((block) => (
                <section key={block.headingId} id={block.headingId}>
                  <h2 className="text-base font-semibold text-zinc-900">
                    {block.heading}
                  </h2>
                  <div className="mt-2.5 space-y-2.5 text-sm leading-relaxed text-zinc-600">
                    {block.body.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                  </div>

                  {block.bullets && (
                    <ul className="mt-3 space-y-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs leading-relaxed text-zinc-700">
                      {block.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {block.codeBlock && (
                    <pre className="mt-3 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
                      <code>{block.codeBlock}</code>
                    </pre>
                  )}
                </section>
              ))}

              {activeSection.tools && (
                <section id="tool-reference" className="space-y-4">
                  <h2 className="text-base font-semibold text-zinc-900">
                    Registered Tools Reference ({activeSection.tools.length})
                  </h2>
                  <div className="space-y-4">
                    {activeSection.tools.map((tool) => (
                      <div
                        key={tool.label}
                        className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-zinc-900">
                            {tool.label}
                          </h3>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                              tool.approvalRequired.startsWith("Yes")
                                ? "bg-amber-50 text-amber-800"
                                : "bg-emerald-50 text-emerald-700",
                            )}
                          >
                            {tool.approvalRequired}
                          </span>
                        </div>
                        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                          <div>
                            <dt className="font-semibold text-zinc-700">
                              Purpose
                            </dt>
                            <dd className="text-zinc-600">{tool.purpose}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-zinc-700">
                              Problem Solved
                            </dt>
                            <dd className="text-zinc-600">
                              {tool.problemSolved}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-zinc-700">
                              Inputs
                            </dt>
                            <dd className="text-zinc-600">{tool.inputs}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-zinc-700">
                              Expected Output
                            </dt>
                            <dd className="text-zinc-600">{tool.output}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-zinc-700">
                              Permissions
                            </dt>
                            <dd className="text-zinc-600">
                              {tool.permissions}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-zinc-700">
                              Example Prompt
                            </dt>
                            <dd className="italic text-zinc-700">
                              &ldquo;{tool.example}&rdquo;
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {activeSection.faqs && (
                <section id="common-questions" className="space-y-3">
                  <h2 className="text-base font-semibold text-zinc-900">
                    Frequently Asked Questions
                  </h2>
                  <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
                    {activeSection.faqs.map((faq) => (
                      <div key={faq.q} className="p-4">
                        <h3 className="text-sm font-semibold text-zinc-900">
                          {faq.q}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                          {faq.a}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Previous / Next Navigation */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-5">
              {prevSection ? (
                <button
                  type="button"
                  onClick={() => selectSection(prevSection.id)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{prevSection.title}</span>
                </button>
              ) : (
                <span />
              )}

              {nextSection && (
                <button
                  type="button"
                  onClick={() => selectSection(nextSection.id)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <span>{nextSection.title}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </article>
        </main>

        {/* Right Table of Contents */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-20 rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              On This Page
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              {activeSection.headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className="block text-zinc-600 transition-colors hover:text-zinc-900"
                  >
                    {h.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
