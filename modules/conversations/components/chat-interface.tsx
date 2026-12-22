
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Menu, MoreVertical, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Textarea } from "@/components/ui/textarea";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";
import {
  createPersona,
  fetchPersonas,
  setSelectedPersonaId,
} from "@/modules/agents/store/personas.slice";
import {
  deleteConversationById,
  fetchAiModels,
  fetchConversations,
  openConversationById,
  renameConversation,
  setActiveConversationId,
  setChatMessages,
  setHistoryError as setHistoryErrorAction,
  setSelectedModelId as setSelectedModelIdAction,
  DEFAULT_MODEL_OPTION,
  type ChatMessageItem as Message,
} from "@/modules/conversations/store/conversations.slice";
import { ChatInput } from "./chat-input";
import { ChatMessage } from "./chat-message";

interface PendingChatApproval {
  approvalId: string;
  toolName: string;
  toolCallId: string;
  arguments: Record<string, unknown>;
}

const NODE_STATUS_LABELS: Record<string, string> = {
  startPlanning: "Understanding your request...",
  planTask: "Planning steps & tools...",
  callGemini: "Reasoning with Gemini...",
  createApprovalRequest: "Preparing approval request...",
  executeTools: "Running authorized business tools...",
  verifyResults: "Verifying results...",
};

export function ChatInterface() {
  const dispatch = useAppDispatch();
  const {
    items: conversations,
    messages,
    activeConversationId: conversationId,
    modelOptions,
    selectedModelId,
    isHistoryLoading,
    isRenaming,
    isDeleting,
    historyError,
  } = useAppSelector((state) => state.conversations);

  const setMessages = useCallback(
    (
      updater: Message[] | ((prev: Message[]) => Message[]),
    ) => {
      dispatch(setChatMessages(updater));
    },
    [dispatch],
  );
  const setConversationId = useCallback(
    (id: string | null) => {
      dispatch(setActiveConversationId(id));
    },
    [dispatch],
  );
  const setSelectedModelId = useCallback(
    (id: string) => {
      dispatch(setSelectedModelIdAction(id));
    },
    [dispatch],
  );
  const setHistoryError = useCallback(
    (err: string | null) => {
      dispatch(setHistoryErrorAction(err));
    },
    [dispatch],
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isWaitingForFirstChunk, setIsWaitingForFirstChunk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedMessage, setFailedMessage] = useState<Message | null>(null);
  const [failedConversationId, setFailedConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [agentPhaseLabel, setAgentPhaseLabel] = useState<string>(
    "AgentFlow AI is thinking...",
  );
  const [pendingApproval, setPendingApproval] =
    useState<PendingChatApproval | null>(null);
  const [isHandlingApproval, setIsHandlingApproval] = useState(false);

  const personasState = useAppSelector((state) => state.personas);
  const personas = personasState?.items ?? [];
  const selectedPersonaId = personasState?.selectedPersonaId ?? "";
  const creatingPersona = personasState?.creating ?? false;
  const [personaModalOpen, setPersonaModalOpen] = useState(false);
  const [personaName, setPersonaName] = useState("");
  const [personaPrompt, setPersonaPrompt] = useState("");

  useEffect(() => {
    void dispatch(fetchAiModels());
    void dispatch(fetchConversations());
    void dispatch(fetchPersonas());
  }, [dispatch]);

  const loadConversations = useCallback(async () => {
    await dispatch(fetchConversations());
  }, [dispatch]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, isLoading]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target;

      if (
        target instanceof Element &&
        !target.closest("[data-conversation-menu]")
      ) {
        setOpenMenuId(null);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  async function openConversation(id: string) {
    const action = await dispatch(openConversationById(id));
    if (openConversationById.fulfilled.match(action)) {
      setFailedMessage(null);
      setFailedConversationId(null);
      setError(null);
      setIsHistoryOpen(false);
    }
  }

  async function handleRenameConversation(id: string) {
    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle || isRenaming) return;

    const action = await dispatch(renameConversation({ id, title: trimmedTitle }));
    if (renameConversation.fulfilled.match(action)) {
      setRenamingId(null);
      setNewTitle("");
    }
  }

  function handleNewChat() {
    setConversationId(null);
    setMessages([]);
    setError(null);
    setFailedMessage(null);
    setFailedConversationId(null);
    setIsHistoryOpen(false);
  }

  async function confirmDeleteConversation() {
    if (!deleteTargetId) return;
    const action = await dispatch(deleteConversationById(deleteTargetId));
    if (deleteConversationById.fulfilled.match(action)) {
      if (conversationId === deleteTargetId) {
        setError(null);
        setFailedMessage(null);
        setFailedConversationId(null);
      }
      setOpenMenuId(null);
      setDeleteTargetId(null);
    }
  }

  
  async function handleSend(
    content: string,
    preferredTool?: string | null,
    isRetry = false,
  ) {
    if (isLoading || (isRetry && !failedMessage)) return;

    setError(null);
    setIsLoading(true);
    setIsWaitingForFirstChunk(true);
    setAgentPhaseLabel("AgentFlow AI is thinking...");
    setPendingApproval(null);

    // Preserve failure details until a retry succeeds.
    if (!isRetry) {
      setFailedMessage(null);
      setFailedConversationId(null);
    }

    const userMessage: Message = isRetry
      ? failedMessage!
      : {
          id: crypto.randomUUID(),
          role: "user",
          content,
        };

    if (!isRetry) {
      setMessages((current) => [...current, userMessage]);
    }

    const targetConversationId = isRetry
      ? failedConversationId || conversationId
      : conversationId;

    let assistantContent = "";
    const assistantMessageId = crypto.randomUUID();
    let assistantMessageAdded = false;
    
    let renderTimeout: ReturnType<typeof setTimeout> | null = null;

    // Update the displayed assistant message using the accumulated content.
    function flushAssistantMessage() {
      if (!assistantMessageAdded) return;

      setMessages((current) =>
        current.map((message) =>
          message.id === assistantMessageId
            ? { ...message, content: assistantContent }
            : message,
        ),
      );
    }

    // Batch frequent Gemini chunks into fewer UI updates.
    function scheduleAssistantUpdate() {
      if (renderTimeout !== null) return;

      renderTimeout = setTimeout(() => {
        renderTimeout = null;
        flushAssistantMessage();
      }, 60);
    }

    let receivedDoneEvent = false;
    let streamErrorMessage: string | null = null;
    let returnedConversationId: string | null = targetConversationId;

    const activeModel =
      modelOptions.find((m) => m.id === selectedModelId) ?? DEFAULT_MODEL_OPTION;
    const activePersona = personas.find((p) => p.id === selectedPersonaId);

    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: content,
          provider: activeModel.provider,
          model: activeModel.id,
          stream: true,
          agentMode: activeModel.supportsAgentTools,
          ...(activePersona?.systemPrompt
            ? { systemInstruction: activePersona.systemPrompt }
            : {}),
          ...(preferredTool ? { preferredTool } : {}),
          ...(targetConversationId && {
            conversationId: targetConversationId,
          }),
          ...(isRetry && { retry: true }),
        }),
      });

      if (!response.ok) {
        const result = await response.json();

        returnedConversationId =
          result.data?.conversationId ?? returnedConversationId;

        throw new Error(
          result.error || "Unable to generate an AI response.",
        );
      }

      if (!response.body) {
        throw new Error("The server did not return a response stream.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      function processEvent(rawEvent: string) {
        const data = rawEvent
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");

        if (!data) return;

        const event = JSON.parse(data) as {
          type?: string;
          text?: string;
          node?: string;
          error?: string;
          code?: string;
          conversationId?: string | null;
          approvalId?: string;
          toolName?: string;
          toolCallId?: string;
          arguments?: Record<string, unknown>;
        };

        if (typeof event.conversationId === "string") {
          returnedConversationId = event.conversationId;
          setConversationId(event.conversationId);
        }

        if (event.type === "status" && typeof event.node === "string") {
          const label = NODE_STATUS_LABELS[event.node];
          if (label) {
            setAgentPhaseLabel(label);
          }
        }

        if (
          event.type === "approval_required" &&
          typeof event.approvalId === "string" &&
          typeof event.toolName === "string"
        ) {
          setPendingApproval({
            approvalId: event.approvalId,
            toolName: event.toolName,
            toolCallId: event.toolCallId ?? "",
            arguments: event.arguments ?? {},
          });
        }

        if (event.type === "chunk" && typeof event.text === "string") {
          assistantContent += event.text;

          setIsWaitingForFirstChunk(false);

          if (!assistantMessageAdded) {
            assistantMessageAdded = true;

            // Display the first chunk immediately.
            setMessages((current) => [
              ...current,
              {
                id: assistantMessageId,
                role: "assistant",
                content: assistantContent,
              },
            ]);
          } else {
            // Batch subsequent chunks to reduce Markdown re-rendering.
            scheduleAssistantUpdate();
          }
        }

        if (event.type === "error") {
          streamErrorMessage =
            event.error || "Unable to complete the AI response.";

          throw new Error(streamErrorMessage);
        }

        if (event.type === "done") {
          receivedDoneEvent = true;
          setIsWaitingForFirstChunk(false);

          if (renderTimeout !== null) {
            clearTimeout(renderTimeout);
            renderTimeout = null;
          }

          flushAssistantMessage();
        }
      }

      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf("\n\n");

        while (boundary !== -1) {
          const rawEvent = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);

          processEvent(rawEvent);

          if (receivedDoneEvent) break;

          boundary = buffer.indexOf("\n\n");
        }

        if (receivedDoneEvent) break;
      }

      // Process a final event if the stream ended without a trailing delimiter.
      buffer += decoder.decode();

      if (!receivedDoneEvent && buffer.trim()) {
        processEvent(buffer);
      }

      if (!receivedDoneEvent) {
        throw new Error(
          "The AI response ended unexpectedly. Please try again.",
        );
      }

      // Clear retry state only after successful completion.
      setFailedMessage(null);
      setFailedConversationId(null);
      setError(null);
      if (!targetConversationId) {
        void loadConversations();
      }
    } catch (err) {
      if (assistantMessageAdded) {
        setMessages((current) =>
          current.filter(
            (message) => message.id !== assistantMessageId,
          ),
        );
      }

      const retryConversationId =
        returnedConversationId || targetConversationId;

      if (retryConversationId) {
        setConversationId(retryConversationId);
        setFailedConversationId(retryConversationId);
      }

      // Keep the failed message available for another retry.
      setFailedMessage(userMessage);

      setError(
        streamErrorMessage ||
          (err instanceof Error
            ? err.message
            : "Unable to connect to the server. Please try again."),
      );
    } finally {
      if (renderTimeout !== null) {
        clearTimeout(renderTimeout);
      }

      setIsWaitingForFirstChunk(false);
      setIsLoading(false);
    }
  }


  async function handleApprovalDecision(decision: "approve" | "reject") {
    if (!pendingApproval || isHandlingApproval) return;
    setIsHandlingApproval(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/agents/approvals/${pendingApproval.approvalId}/${decision}`,
        { method: "POST" },
      );
      const data = (await response.json()) as {
        success?: boolean;
        error?: string;
        result?: { finalResponse?: string; status?: string };
      };

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || `Unable to ${decision} the requested action.`,
        );
      }

      const followUpContent =
        decision === "approve"
          ? data.result?.finalResponse ||
            "The approved action has been executed."
          : "The action was rejected and was not executed.";

      setPendingApproval(null);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: followUpContent,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to process approval decision.",
      );
    } finally {
      setIsHandlingApproval(false);
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-6xl flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xs">
      <header className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-zinc-900">
            {isHistoryOpen ? "Conversation History" : "AI Assistant"}
          </h1>

          {!isHistoryOpen && (
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              Chat with AgentFlow AI to search customers, query docs, or trigger actions.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="AI Model"
            value={selectedModelId}
            onChange={(e) => setSelectedModelId(e.target.value)}
            disabled={isLoading}
            className="h-8 max-w-[230px] rounded-md border border-zinc-200 bg-white px-2 text-xs text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900 disabled:opacity-50"
          >
            {modelOptions.map((option) => (
              <option
                key={option.id}
                value={option.id}
                disabled={!option.available}
              >
                {option.label}
                {!option.available ? " (Add GROQ_API_KEY)" : ""}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={messages.length === 0}
            onClick={() => {
              const md = messages
                .map((m) => `### ${m.role === "user" ? "You" : "AgentFlow AI"}\n\n${m.content}`)
                .join("\n\n---\n\n");
              const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `agentflow-chat-${Date.now()}.md`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            title="Export chat as Markdown"
            className="h-8 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleNewChat}
            className="h-8 gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </Button>

          <button
            type="button"
            onClick={() => setIsHistoryOpen((current) => !current)}
            aria-label={isHistoryOpen ? "Close conversation history" : "Open conversation history"}
            title={isHistoryOpen ? "Close history" : "Conversation history"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 md:hidden"
          >
            {isHistoryOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </header>
      
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Conversation History Sidebar */}
        <aside
            className={`${isHistoryOpen ? "flex flex-1 min-h-0" : "hidden"} flex-col border-b border-gray-200 bg-white md:flex md:w-64 md:flex-none md:border-b-0 md:border-r`}
          >

          <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
            {isHistoryLoading && conversations.length === 0 && (
              <Loader centered label="Loading conversations" />
            )}

            {historyError && (
              <p role="alert" className="px-2 py-3 text-sm text-red-600">
                {historyError}
              </p>
            )}

            {!isHistoryLoading &&
              !historyError &&
              conversations.length === 0 && (
                <p className="px-2 py-3 text-sm text-gray-500">
                  No previous conversations.
                </p>
              )}
            
              {conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={cn(
                    "flex items-center gap-1 rounded-md transition-colors",
                    conversation.id === conversationId
                      ? "bg-zinc-100"
                      : "hover:bg-zinc-50",
                  )}
                >
                  {renamingId === conversation.id ? (
                    <form
                      className="flex min-w-0 flex-1 items-center gap-1 p-1"
                      onSubmit={(event) => {
                        event.preventDefault();
                        handleRenameConversation(conversation.id);
                      }}
                    >
                      <input
                        autoFocus
                        value={newTitle}
                        onChange={(event) => setNewTitle(event.target.value)}
                        maxLength={255}
                        disabled={isRenaming}
                        className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-2 text-sm outline-none focus:border-blue-500"
                      />

                      <button
                        type="submit"
                        disabled={isRenaming || !newTitle.trim()}
                        className="rounded px-2 py-2 text-sm text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                        aria-label="Save conversation title"
                      >
                        Save
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openConversation(conversation.id)}
                        className="min-w-0 flex-1 truncate rounded-lg px-3 py-3 text-left text-sm text-gray-700"
                        title={conversation.title}
                      >
                        {conversation.title}
                      </button>              
                       <div
                          data-conversation-menu
                          className="relative shrink-0"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId((current) =>
                                current === conversation.id ? null : conversation.id
                              )
                            }
                            className="rounded-md p-2 text-gray-500 hover:bg-gray-200 hover:text-gray-900"
                            aria-label={`Options for ${conversation.title}`}
                            title="More options"
                          >
                            <MoreVertical size={18} />
                          </button>

                          {openMenuId === conversation.id && (
                            <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingId(conversation.id);
                                  setNewTitle(conversation.title);
                                  setHistoryError(null);
                                  setOpenMenuId(null);
                                }}
                                className="block w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
                              >
                                Rename
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteTargetId(conversation.id);
                                  setOpenMenuId(null);
                                }}
                                className="block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                    </>
                  )}
                </div>
              ))}

          </div>
        </aside>

       {/* Chat Content */}
       <section
          className={`${isHistoryOpen ? "hidden" : "flex"} min-h-0 min-w-0 flex-1 flex-col md:flex`}
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-gray-50/70 p-3 sm:p-4 md:p-6">
            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <h2 className="text-xl font-semibold text-gray-900">
                  How can I help you today?
                </h2>
                <p className="mt-2 max-w-md text-sm text-gray-500">
                  Ask questions, explore ideas, or get help with your business
                  workflows.
                </p>
              </div>
            )}

            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                role={message.role}
                content={message.content}
              />
            ))}

           {isWaitingForFirstChunk && (
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                <span>{agentPhaseLabel}</span>
              </div>
            )}

            {pendingApproval && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-900">
                      Approval Required:{" "}
                      {pendingApproval.toolName.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-amber-800">
                      Review the details below before authorizing this action.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={messages.length === 0}
            onClick={() => {
              const md = messages
                .map((m) => `### ${m.role === "user" ? "You" : "AgentFlow AI"}\n\n${m.content}`)
                .join("\n\n---\n\n");
              const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `agentflow-chat-${Date.now()}.md`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            title="Export chat as Markdown"
            className="h-8 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </Button>

          <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isHandlingApproval}
                      onClick={() => void handleApprovalDecision("reject")}
                      className="h-8 border-amber-300 bg-white text-xs text-amber-900 hover:bg-amber-100"
                    >
                      Reject
                    </Button>
                    <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={messages.length === 0}
            onClick={() => {
              const md = messages
                .map((m) => `### ${m.role === "user" ? "You" : "AgentFlow AI"}\n\n${m.content}`)
                .join("\n\n---\n\n");
              const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `agentflow-chat-${Date.now()}.md`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            title="Export chat as Markdown"
            className="h-8 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </Button>

          <Button
                      type="button"
                      size="sm"
                      loading={isHandlingApproval}
                      onClick={() => void handleApprovalDecision("approve")}
                      className="h-8 bg-amber-700 text-xs text-white hover:bg-amber-800"
                    >
                      Approve &amp; Continue
                    </Button>
                  </div>
                </div>
                {Object.keys(pendingApproval.arguments).length > 0 && (
                  <dl className="mt-3 grid gap-1.5 rounded-md border border-amber-200/80 bg-white/80 p-2.5 text-xs sm:grid-cols-2">
                    {Object.entries(pendingApproval.arguments)
                      .filter(([key]) => key !== "workspaceId")
                      .map(([key, val]) => (
                        <div key={key} className="min-w-0">
                          <dt className="font-medium text-amber-900/80 capitalize">
                            {key.replace(/([A-Z])/g, " $1").trim()}
                          </dt>
                          <dd className="truncate text-zinc-800">
                            {typeof val === "string" ? val : JSON.stringify(val)}
                          </dd>
                        </div>
                      ))}
                  </dl>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
            
          </div>

          <div className="border-t border-gray-200 bg-white p-4">
          {error && (
                <div className="mb-3 flex items-center justify-between gap-3">
                    <p role="alert" className="text-sm text-red-600">
                    {error}
                    </p>

                    {failedMessage && (
                    <button
                        type="button"
                        onClick={() => handleSend(failedMessage.content, null, true)}
                        disabled={isLoading}
                        className="rounded-lg border border-blue-200 px-3 py-1.5 text-sm font-medium text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
                    >
                        Retry
                    </button>
                    )}
                </div>
            )}

            <ChatInput
              onSend={handleSend}
              disabled={isLoading}
              personas={personas}
              selectedPersonaId={selectedPersonaId}
              onSelectPersona={(id) => dispatch(setSelectedPersonaId(id))}
              onOpenNewPersona={() => setPersonaModalOpen(true)}
            />
            <p className="mt-2 text-center text-xs text-gray-400">
              AI responses may contain inaccuracies.
            </p>
          </div>
        </section>
       </div>

       <Dialog
         open={personaModalOpen}
         onClose={() => setPersonaModalOpen(false)}
         title="Create Agent Persona"
         description="Save custom instructions for your AI assistant."
         maxWidthClassName="max-w-md"
         footer={
           <>
             <Button
               type="button"
               variant="outline"
               size="sm"
               onClick={() => setPersonaModalOpen(false)}
             >
               Cancel
             </Button>
             <Button
               type="button"
               size="sm"
               loading={creatingPersona}
               disabled={!personaName.trim() || !personaPrompt.trim()}
               onClick={async () => {
                 const action = await dispatch(
                   createPersona({
                     name: personaName.trim(),
                     systemPrompt: personaPrompt.trim(),
                   }),
                 );
                 if (createPersona.rejected.match(action)) {
                   toast.error(action.payload ?? "Failed to create persona.");
                   return;
                 }
                 toast.success(`Persona "${action.payload.name}" created.`);
                 setPersonaName("");
                 setPersonaPrompt("");
                 setPersonaModalOpen(false);
               }}
             >
               Save Persona
             </Button>
           </>
         }
       >
         <div className="space-y-3">
           <div className="space-y-1">
             <label className="text-xs font-medium text-zinc-700">
               Persona Name *
             </label>
             <Input
               value={personaName}
               onChange={(e) => setPersonaName(e.target.value)}
               placeholder="e.g. Customer Support Specialist"
             />
           </div>
           <div className="space-y-1">
             <label className="text-xs font-medium text-zinc-700">
               System Instructions *
             </label>
             <Textarea
               rows={4}
               value={personaPrompt}
               onChange={(e) => setPersonaPrompt(e.target.value)}
               placeholder="Always respond empathetically, check customer records first, and summarize next steps clearly."
             />
           </div>
         </div>
       </Dialog>

       <ConfirmDialog
         open={Boolean(deleteTargetId)}
         onClose={() => setDeleteTargetId(null)}
         onConfirm={confirmDeleteConversation}
         title="Delete conversation"
         description="Are you sure you want to delete this conversation? All messages in this thread will be permanently removed."
         confirmLabel="Delete"
         loading={isDeleting}
       />
     </div>  
  );
}
