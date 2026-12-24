"use client";

import {
  Copy,
  FileText,
  FolderPlus,
  Globe,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  createWorkspace,
  deleteDocument,
  fetchDocuments,
  fetchWorkspaces,
  ingestUrl,
  searchKnowledgeBase,
  setSelectedWorkspaceId,
  uploadDocument,
  type DocumentItem,
} from "@/modules/knowledge-base/store/knowledge-base.slice";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function DocumentsDashboard() {
  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    workspaces,
    selectedWorkspaceId,
    documents,
    loadingWorkspaces,
    loadingDocs,
    refreshingDocs,
    uploading,
    creatingWorkspace,
    deleting,
    ingestingUrl,
    searching,
    hasSearched,
    ragAnswer,
    matches,
  } = useAppSelector((state) => state.knowledgeBase);

  // Create workspace modal
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newWorkspaceDesc, setNewWorkspaceDesc] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);

  // URL ingestion
  const [urlToIngest, setUrlToIngest] = useState("");

  // Semantic / RAG search
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"rag" | "search">("rag");

  const loadDocuments = useCallback(
    async (workspaceId: string) => {
      if (!workspaceId) return;
      const action = await dispatch(fetchDocuments(workspaceId));
      if (fetchDocuments.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to load documents.");
      }
    },
    [dispatch],
  );

  async function handleIngestUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWorkspaceId || !urlToIngest.trim()) return;
    const action = await dispatch(
      ingestUrl({ workspaceId: selectedWorkspaceId, url: urlToIngest.trim() }),
    );
    if (ingestUrl.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to ingest URL.");
      return;
    }
    setUrlToIngest("");
    toast.success(
      `Indexed "${action.payload?.name ?? "webpage"}" into Knowledge Base.`,
    );
    await loadDocuments(selectedWorkspaceId);
  }

  useEffect(() => {
    void dispatch(fetchWorkspaces()).then((action) => {
      if (fetchWorkspaces.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to load workspaces.");
      }
    });
  }, [dispatch]);

  useEffect(() => {
    if (!selectedWorkspaceId) return;
    void loadDocuments(selectedWorkspaceId);
  }, [selectedWorkspaceId, loadDocuments]);

  async function handleCreateWorkspace(event: FormEvent) {
    event.preventDefault();
    if (!newWorkspaceName.trim()) return;
    const action = await dispatch(
      createWorkspace({
        name: newWorkspaceName.trim(),
        description: newWorkspaceDesc.trim() || undefined,
      }),
    );
    if (createWorkspace.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create workspace.");
      return;
    }
    toast.success("Workspace created.");
    setNewWorkspaceName("");
    setNewWorkspaceDesc("");
    setWorkspaceModalOpen(false);
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file || !selectedWorkspaceId) return;
    const action = await dispatch(
      uploadDocument({ workspaceId: selectedWorkspaceId, file }),
    );
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (uploadDocument.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to upload document.");
      return;
    }
    toast.success(`Uploaded "${file.name}" to knowledge base.`);
    await loadDocuments(selectedWorkspaceId);
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const action = await dispatch(deleteDocument(deleteTarget.id));
    if (deleteDocument.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to delete document.");
      return;
    }
    toast.success("Document deleted.");
    setDeleteTarget(null);
  }

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    if (!query.trim() || !selectedWorkspaceId) return;
    const action = await dispatch(
      searchKnowledgeBase({
        workspaceId: selectedWorkspaceId,
        query: query.trim(),
        mode: searchMode,
      }),
    );
    if (searchKnowledgeBase.rejected.match(action)) {
      toast.error(action.payload ?? "Search failed.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Knowledge Base Documents
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Upload documents so your AI assistants can search and answer
            questions from them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWorkspaceModalOpen(true)}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            New Workspace
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.csv,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain,text/markdown"
            className="hidden"
            onChange={(e) => void handleFileUpload(e.target.files?.[0])}
          />
          <Button
            type="button"
            size="sm"
            loading={uploading}
            disabled={!selectedWorkspaceId}
            onClick={() => fileInputRef.current?.click()}
          >
            {!uploading && <Upload className="h-3.5 w-3.5" />}
            Upload Document
          </Button>
        </div>
      </div>

      {/* Workspace Selector */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <label
              htmlFor="kb-workspace"
              className="shrink-0 text-xs font-medium text-zinc-700"
            >
              Workspace
            </label>
            {loadingWorkspaces ? (
              <Skeleton className="h-9 w-56" />
            ) : workspaces.length === 0 ? (
              <span className="text-xs text-zinc-500">
                No workspaces yet. Create one to upload documents.
              </span>
            ) : (
              <Select
                id="kb-workspace"
                value={selectedWorkspaceId}
                onChange={(e) => {
                  dispatch(setSelectedWorkspaceId(e.target.value));
                }}
                className="max-w-xs"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="flex items-center gap-2">
            {selectedWorkspaceId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(selectedWorkspaceId);
                  toast.success("Workspace ID copied to clipboard.");
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy ID
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!selectedWorkspaceId || loadingDocs || refreshingDocs}
              onClick={() => void loadDocuments(selectedWorkspaceId)}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingDocs || refreshingDocs ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {selectedWorkspaceId && (
        <Card>
          <CardContent className="p-4">
            <form
              onSubmit={(e) => void handleIngestUrl(e)}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                <Globe className="h-4 w-4 text-zinc-500" />
                Import Webpage URL:
              </div>
              <Input
                type="url"
                required
                value={urlToIngest}
                onChange={(e) => setUrlToIngest(e.target.value)}
                placeholder="https://docs.example.com/guide"
                disabled={ingestingUrl}
                className="min-w-[240px] flex-1"
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                loading={ingestingUrl}
                disabled={!urlToIngest.trim()}
              >
                Import URL
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Document List */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Indexed Documents</CardTitle>
              <CardDescription>
                Supports PDF, DOCX, XLSX, CSV, TXT, and Markdown files.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loadingDocs ? (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : documents.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<FileText className="h-5 w-5" />}
                    title="No documents in this workspace"
                    description="Upload a PDF, DOCX, TXT, or Markdown file to index it for AI retrieval."
                    action={
                      selectedWorkspaceId ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Upload Document
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setWorkspaceModalOpen(true)}
                        >
                          <FolderPlus className="h-3.5 w-3.5" />
                          Create Workspace
                        </Button>
                      )
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-zinc-50/70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-zinc-900">
                            {doc.name}
                          </p>
                          <Badge
                            variant={
                              doc.status === "ready" || doc.status === "indexed"
                                ? "success"
                                : doc.status === "failed"
                                  ? "danger"
                                  : "neutral"
                            }
                          >
                            {doc.status}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          {formatBytes(doc.fileSize)}
                          {typeof doc.chunkCount === "number"
                            ? ` · ${doc.chunkCount} chunks`
                            : ""}
                          {doc.createdAt
                            ? ` · ${new Date(doc.createdAt).toLocaleDateString()}`
                            : ""}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${doc.name}`}
                        onClick={() => setDeleteTarget(doc)}
                        className="text-zinc-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RAG & Semantic Search */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Document Search &amp; AI Q&amp;A</CardTitle>
              <CardDescription>
                Search your workspace documents or ask AI for synthesized
                answers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={(e) => void handleSearch(e)} className="space-y-3">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="xs"
                    variant={searchMode === "rag" ? "default" : "outline"}
                    onClick={() => setSearchMode("rag")}
                  >
                    <Sparkles className="h-3 w-3" />
                    Ask AI
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant={searchMode === "search" ? "default" : "outline"}
                    onClick={() => setSearchMode("search")}
                  >
                    <Search className="h-3 w-3" />
                    Chunk Search
                  </Button>
                </div>

                <div className="flex gap-2">
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ask a question about your documents..."
                    disabled={!selectedWorkspaceId || searching}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    loading={searching}
                    disabled={!selectedWorkspaceId || !query.trim()}
                    className="h-9 shrink-0"
                  >
                    Search
                  </Button>
                </div>
              </form>

              {ragAnswer && (
                <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3.5 text-xs leading-relaxed text-zinc-800">
                  <p className="mb-1.5 font-semibold text-zinc-900">
                    AI Answer
                  </p>
                  <p className="whitespace-pre-wrap">{ragAnswer}</p>
                </div>
              )}

              {hasSearched && !ragAnswer && matches.length === 0 && (
                <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-500">
                  No matching document chunks found for this query.
                </div>
              )}

              {matches.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-zinc-700">
                    Matched Excerpts ({matches.length})
                  </p>
                  <div className="space-y-2">
                    {matches.map((match, idx) => (
                      <div
                        key={`${match.documentId}-${idx}`}
                        className="rounded-md border border-zinc-200 bg-white p-3 text-xs"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-zinc-800">
                            {match.documentName || "Document chunk"}
                          </span>
                          <Badge variant="neutral">
                            {(match.similarity * 100).toFixed(0)}% match
                          </Badge>
                        </div>
                        <p className="line-clamp-4 leading-relaxed text-zinc-600">
                          {match.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* New Workspace Modal */}
      <Dialog
        open={workspaceModalOpen}
        onClose={() => setWorkspaceModalOpen(false)}
        title="Create Workspace"
        description="Group knowledge base documents and team access."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setWorkspaceModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-workspace-form"
              size="sm"
              loading={creatingWorkspace}
              disabled={!newWorkspaceName.trim()}
            >
              Create Workspace
            </Button>
          </>
        }
      >
        <form
          id="create-workspace-form"
          onSubmit={(e) => void handleCreateWorkspace(e)}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="ws-name"
              className="block text-xs font-medium text-zinc-700"
            >
              Workspace name
            </label>
            <Input
              id="ws-name"
              value={newWorkspaceName}
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              placeholder="e.g., Customer Support KB"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="ws-desc"
              className="block text-xs font-medium text-zinc-700"
            >
              Description (optional)
            </label>
            <Input
              id="ws-desc"
              value={newWorkspaceDesc}
              onChange={(e) => setNewWorkspaceDesc(e.target.value)}
              placeholder="Internal playbooks and product docs"
            />
          </div>
        </form>
      </Dialog>

      {/* Delete Document Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete document"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Its indexed chunks will also be removed.`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}
