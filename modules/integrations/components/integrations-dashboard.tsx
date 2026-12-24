"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  GitBranch,
  KeyRound,
  Mail,
  MessageSquare,
  Plug,
  RefreshCw,
  Send,
  Sheet,
  Trash2,
  Webhook,
  XCircle,
} from "lucide-react";

import { Loader } from "@/components/ui/loader";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import type {
  CustomRestEndpointPreset,
  IntegrationProvider,
  IntegrationSummary,
} from "@/modules/integrations/core/integration.types";
import { importApiSnippet } from "@/modules/integrations/custom-rest/api-importer";
import {
  createIntegration,
  deleteIntegration,
  executeIntegrationEndpoint,
  fetchIntegrations,
  importOpenApiSpec,
  setIntegrationsBanner,
  testIntegration,
  updateIntegration,
} from "@/modules/integrations/store/integrations.slice";

const PROVIDER_ICONS: Record<IntegrationProvider, typeof Mail> = {
  gmail: Mail,
  google_sheets: Sheet,
  slack: MessageSquare,
  custom_rest: Webhook,
  discord: MessageSquare,
  telegram: Send,
  github: GitBranch,
};

function StatusBadge({ integration }: { integration: IntegrationSummary }) {
  if (integration.status === "connected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Connected ({integration.mode === "mock" ? "Mock" : "Live"})
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
      <XCircle className="h-3.5 w-3.5" />
      {integration.status}
    </span>
  );
}

export function IntegrationsDashboard({
  initialQueryError,
  initialConnectedProvider,
}: {
  initialQueryError?: string;
  initialConnectedProvider?: string;
}) {
  const dispatch = useAppDispatch();
  const { items: integrations, catalog, loading, refreshing, busyId, banner } =
    useAppSelector((state) => state.integrations);
  const setBanner = useCallback(
    (next: { type: "success" | "error"; text: string } | null) => {
      dispatch(setIntegrationsBanner(next));
    },
    [dispatch],
  );

  useEffect(() => {
    if (initialQueryError) {
      dispatch(setIntegrationsBanner({ type: "error", text: initialQueryError }));
    } else if (initialConnectedProvider) {
      dispatch(
        setIntegrationsBanner({
          type: "success",
          text: `Successfully connected ${initialConnectedProvider} via OAuth 2.0.`,
        }),
      );
    }
  }, [dispatch, initialQueryError, initialConnectedProvider]);

  // Custom REST API modal state
  const [showRestForm, setShowRestForm] = useState(false);
  const [restName, setRestName] = useState("External Business API");
  const [restBaseUrl, setRestBaseUrl] = useState("https://jsonplaceholder.typicode.com");
  const [restAuthType, setRestAuthType] = useState<"none" | "bearer" | "api_key">("none");
  const [restApiKeyHeader, setRestApiKeyHeader] = useState("X-API-Key");
  const [restSecret, setRestSecret] = useState("");
  const [restEndpoints, setRestEndpoints] = useState<CustomRestEndpointPreset[]>([]);
  const [importInput, setImportInput] = useState("");
  const [openApiUrl, setOpenApiUrl] = useState("");

  // Connected Custom REST Endpoints & Token Refresh panel
  const [activeEndpointsConnId, setActiveEndpointsConnId] = useState<string | null>(null);
  const [appendSnippet, setAppendSnippet] = useState("");
  const [testPath, setTestPath] = useState("/");
  const [testMethod, setTestMethod] = useState<"GET" | "POST" | "PUT" | "PATCH" | "DELETE">("GET");
  const [testBody, setTestBody] = useState("");
  const [testResponse, setTestResponse] = useState<string | null>(null);
  const [refreshTokenConnId, setRefreshTokenConnId] = useState<string | null>(null);
  const [refreshTokenValue, setRefreshTokenValue] = useState("");

  // Slack Webhook / Bot Token modal state
  const [showSlackWebhook, setShowSlackWebhook] = useState(false);
  const [slackAuthMode, setSlackAuthMode] = useState<"webhook" | "bot_token">("webhook");
  const [slackWebhookUrl, setSlackWebhookUrl] = useState("");
  const [slackBotToken, setSlackBotToken] = useState("");
  const [slackChannel, setSlackChannel] = useState("#general");

  // Discord / Telegram / GitHub quick setup modal state
  const [quickSetupProvider, setQuickSetupProvider] = useState<
    "discord" | "telegram" | "github" | null
  >(null);
  const [quickSecret, setQuickSecret] = useState("");
  const [quickTarget, setQuickTarget] = useState("");

  const loadIntegrations = useCallback(async () => {
    await dispatch(fetchIntegrations());
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchIntegrations());
  }, [dispatch]);

  async function handleConnectMock(provider: IntegrationProvider) {
    const action = await dispatch(
      createIntegration({
        busyKey: `mock:${provider}`,
        successMessage: `Connected ${provider} in Mock Mode.`,
        body: {
          provider,
          mode: "mock",
          config:
            provider === "custom_rest"
              ? { baseUrl: "https://mock.api.local", authType: "none" }
              : provider === "slack"
                ? { defaultChannel: "#general" }
                : {},
        },
      }),
    );
    if (createIntegration.fulfilled.match(action)) {
      await loadIntegrations();
    }
  }

  async function handleTestConnection(integrationId: string) {
    await dispatch(testIntegration(integrationId));
    await loadIntegrations();
  }

  async function handleDelete(integrationId: string) {
    const action = await dispatch(deleteIntegration(integrationId));
    if (deleteIntegration.fulfilled.match(action)) {
      await loadIntegrations();
    }
  }

  async function handleCreateLiveRest(e: React.FormEvent) {
    e.preventDefault();
    const action = await dispatch(
      createIntegration({
        busyKey: "live:custom_rest",
        successMessage: "Custom REST API connected.",
        body: {
          provider: "custom_rest",
          name: restName,
          mode: "live",
          accountLabel: restBaseUrl,
          config: {
            baseUrl: restBaseUrl,
            authType: restAuthType,
            apiKeyHeader: restApiKeyHeader,
            ...(restEndpoints.length > 0 ? { endpoints: restEndpoints } : {}),
          },
          credentials:
            restAuthType === "bearer" && restSecret
              ? { bearerToken: restSecret }
              : restAuthType === "api_key" && restSecret
                ? { apiKey: restSecret }
                : undefined,
        },
      }),
    );
    if (createIntegration.fulfilled.match(action)) {
      setShowRestForm(false);
      setRestSecret("");
      setRestEndpoints([]);
      setImportInput("");
      setOpenApiUrl("");
      await loadIntegrations();
    }
  }

  function handleParseSnippet() {
    setBanner(null);
    try {
      const imported = importApiSnippet(importInput, restBaseUrl);
      if (imported.name) setRestName(imported.name);
      setRestBaseUrl(imported.baseUrl);
      if (imported.authType === "bearer" || imported.authType === "api_key" || imported.authType === "none") {
        setRestAuthType(imported.authType);
      }
      if (imported.apiKeyHeader) setRestApiKeyHeader(imported.apiKeyHeader);
      if (imported.secretValue) setRestSecret(imported.secretValue);
      setRestEndpoints(imported.endpoints);
      setBanner({
        type: "success",
        text: `Imported ${imported.endpoints.length} endpoint(s) from snippet.`,
      });
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to parse snippet.",
      });
    }
  }

  async function handleFetchOpenApi() {
    if (!openApiUrl.trim()) return;
    const action = await dispatch(importOpenApiSpec(openApiUrl.trim()));
    if (importOpenApiSpec.fulfilled.match(action)) {
      if (action.payload.name) setRestName(action.payload.name);
      setRestBaseUrl(action.payload.baseUrl);
      setRestEndpoints(action.payload.endpoints);
    }
  }

  async function handleAppendEndpointToConn(conn: IntegrationSummary) {
    setBanner(null);
    try {
      const imported = importApiSnippet(
        appendSnippet,
        typeof conn.config.baseUrl === "string" ? conn.config.baseUrl : undefined,
      );
      const existing = Array.isArray(conn.config.endpoints)
        ? (conn.config.endpoints as CustomRestEndpointPreset[])
        : [];
      const merged = [
        ...existing.filter(
          (e) => !imported.endpoints.some((n) => n.id === e.id),
        ),
        ...imported.endpoints,
      ];
      const action = await dispatch(
        updateIntegration({
          integrationId: conn.id,
          busyKey: `append:${conn.id}`,
          successMessage: `Saved ${imported.endpoints.length} endpoint(s) to ${conn.name}.`,
          body: { config: { ...conn.config, endpoints: merged } },
        }),
      );
      if (updateIntegration.fulfilled.match(action)) {
        setAppendSnippet("");
        await loadIntegrations();
      }
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to parse snippet.",
      });
    }
  }

  async function handleRunEndpointTest(integrationId: string) {
    setTestResponse(null);
    try {
      let parsedBody: unknown = undefined;
      if (testBody.trim() && testMethod !== "GET" && testMethod !== "DELETE") {
        parsedBody = JSON.parse(testBody);
      }
      const action = await dispatch(
        executeIntegrationEndpoint({
          integrationId,
          method: testMethod,
          path: testPath,
          body: parsedBody,
        }),
      );
      if (executeIntegrationEndpoint.fulfilled.match(action)) {
        setTestResponse(action.payload);
      } else {
        setTestResponse(action.payload ?? "Failed to execute request.");
      }
    } catch (error) {
      setTestResponse(
        error instanceof Error ? error.message : "Failed to execute request.",
      );
    }
  }

  async function handleRefreshRestToken(conn: IntegrationSummary) {
    if (!refreshTokenValue.trim()) return;
    const authType = conn.config.authType;
    const credentials =
      authType === "bearer"
        ? { bearerToken: refreshTokenValue.trim() }
        : { apiKey: refreshTokenValue.trim() };
    const action = await dispatch(
      updateIntegration({
        integrationId: conn.id,
        busyKey: `refresh:${conn.id}`,
        successMessage: `Updated credentials for ${conn.name}.`,
        body: { credentials },
      }),
    );
    if (updateIntegration.fulfilled.match(action)) {
      setRefreshTokenConnId(null);
      setRefreshTokenValue("");
      await loadIntegrations();
    }
  }

  async function handleCreateSlackWebhook(e: React.FormEvent) {
    e.preventDefault();
    const isBotToken = slackAuthMode === "bot_token";
    const action = await dispatch(
      createIntegration({
        busyKey: "webhook:slack",
        successMessage: isBotToken
          ? "Slack Bot Token connected. Click Test to verify."
          : "Slack Webhook connected.",
        body: {
          provider: "slack",
          name: isBotToken ? "Slack (Bot Token)" : "Slack (Incoming Webhook)",
          mode: "live",
          accountLabel: slackChannel,
          config: {
            authType: isBotToken ? "oauth" : "webhook",
            defaultChannel: slackChannel,
          },
          credentials: isBotToken
            ? { accessToken: slackBotToken.trim() }
            : { webhookUrl: slackWebhookUrl.trim() },
        },
      }),
    );
    if (createIntegration.fulfilled.match(action)) {
      setShowSlackWebhook(false);
      setSlackWebhookUrl("");
      setSlackBotToken("");
      await loadIntegrations();
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Integrations
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Connect external business services in Mock Mode for local testing or
            Live Mode with encrypted OAuth 2.0 and API credentials.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || refreshing}
          onClick={() => void loadIntegrations()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading || refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Provider Catalog */}
      <div className="grid gap-4 md:grid-cols-2">
        {catalog.map((item) => {
          const Icon = PROVIDER_ICONS[item.provider];
          const connected = integrations.filter(
            (i) => i.provider === item.provider,
          );

          return (
            <div
              key={item.provider}
              className="flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-gray-100 p-2.5 text-gray-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-gray-900">
                        {item.displayName}
                      </h2>
                      <p className="text-xs text-gray-500">
                        {item.supportsOAuth ? "OAuth 2.0 + Mock" : "API Key / Bearer + Mock"}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-gray-600">{item.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                <button
                  type="button"
                  disabled={busyId === `mock:${item.provider}`}
                  onClick={() => void handleConnectMock(item.provider)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {busyId === `mock:${item.provider}` ? (
                    <Loader size="xs" className="text-white" />
                  ) : (
                    <Plug className="h-3.5 w-3.5" />
                  )}
                  Connect (Mock Mode)
                </button>

                {item.supportsOAuth && (
                  <a
                    href={`/api/integrations/oauth/${item.provider}/connect`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Connect Live (OAuth)
                  </a>
                )}

                {item.provider === "slack" && (
                  <button
                    type="button"
                    onClick={() => setShowSlackWebhook((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <Webhook className="h-3.5 w-3.5" />
                    Webhook / Bot Token
                  </button>
                )}

                {item.provider === "custom_rest" && (
                  <button
                    type="button"
                    onClick={() => setShowRestForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Configure Live API
                  </button>
                )}

                {(item.provider === "discord" ||
                  item.provider === "telegram" ||
                  item.provider === "github") && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickSetupProvider((cur) =>
                        cur === item.provider ? null : (item.provider as "discord" | "telegram" | "github"),
                      );
                      setQuickSecret("");
                      setQuickTarget("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Configure Live
                  </button>
                )}
              </div>

              {connected.length > 0 && (
                <div className="mt-4 space-y-2 border-t pt-3">
                  {connected.map((conn) => (
                    <div
                      key={conn.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-gray-900">
                            {conn.name}
                          </span>
                          <StatusBadge integration={conn} />
                        </div>
                        {conn.accountLabel && (
                          <p className="mt-0.5 truncate text-gray-500">
                            {conn.accountLabel}
                          </p>
                        )}
                        {conn.lastError && (
                          <p className="mt-0.5 text-red-600">{conn.lastError}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {conn.provider === "custom_rest" && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveEndpointsConnId((cur) =>
                                  cur === conn.id ? null : conn.id,
                                );
                                setTestResponse(null);
                              }}
                              className="rounded border bg-white px-2 py-1 font-medium text-gray-700 hover:bg-gray-100"
                            >
                              Endpoints (
                              {Array.isArray(conn.config.endpoints)
                                ? conn.config.endpoints.length
                                : 0}
                              )
                            </button>
                            {conn.config.authType !== "none" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRefreshTokenConnId((cur) =>
                                    cur === conn.id ? null : conn.id,
                                  )
                                }
                                className="rounded border bg-white px-2 py-1 font-medium text-gray-700 hover:bg-gray-100"
                              >
                                Refresh Token
                              </button>
                            )}
                          </>
                        )}
                        {!(conn.mode === "live" && conn.status === "connected") && (
                          <button
                            type="button"
                            disabled={busyId === `test:${conn.id}`}
                            onClick={() => void handleTestConnection(conn.id)}
                            className="inline-flex items-center gap-1 rounded border bg-white px-2 py-1 font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                          >
                            {busyId === `test:${conn.id}` && <Loader size="xs" />}
                            Test
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === `del:${conn.id}`}
                          onClick={() => void handleDelete(conn.id)}
                          className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          title="Disconnect"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {quickSetupProvider && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const provider = quickSetupProvider;
            const payload =
              provider === "discord"
                ? {
                    provider,
                    name: "Discord (Webhook)",
                    mode: "live",
                    accountLabel: quickTarget.trim() || "Discord Channel",
                    config: {},
                    credentials: { webhookUrl: quickSecret.trim() },
                  }
                : provider === "telegram"
                  ? {
                      provider,
                      name: "Telegram (Bot)",
                      mode: "live",
                      accountLabel: quickTarget.trim() || "Telegram Bot",
                      config: quickTarget.trim()
                        ? { defaultChatId: quickTarget.trim() }
                        : {},
                      credentials: { apiKey: quickSecret.trim() },
                    }
                  : {
                      provider,
                      name: "GitHub (PAT)",
                      mode: "live",
                      accountLabel: quickTarget.trim() || "GitHub",
                      config: quickTarget.trim()
                        ? { defaultRepo: quickTarget.trim() }
                        : {},
                      credentials: { bearerToken: quickSecret.trim() },
                    };
            const action = await dispatch(
              createIntegration({
                busyKey: `quick:${provider}`,
                successMessage: `Connected ${provider}. Click Test to verify.`,
                body: payload,
              }),
            );
            if (createIntegration.fulfilled.match(action)) {
              setQuickSetupProvider(null);
              setQuickSecret("");
              setQuickTarget("");
              await loadIntegrations();
            }
          }}
          className="space-y-4 rounded-xl border bg-white p-5 shadow-xs"
        >
          <h3 className="font-semibold text-gray-900">
            {quickSetupProvider === "discord"
              ? "Connect Discord Webhook"
              : quickSetupProvider === "telegram"
                ? "Connect Telegram Bot"
                : "Connect GitHub (Personal Access Token)"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {quickSetupProvider === "discord"
                  ? "Discord Webhook URL"
                  : quickSetupProvider === "telegram"
                    ? "Bot Token (from @BotFather)"
                    : "GitHub Personal Access Token"}
              </label>
              <input
                type={quickSetupProvider === "discord" ? "url" : "password"}
                required
                placeholder={
                  quickSetupProvider === "discord"
                    ? "https://discord.com/api/webhooks/..."
                    : quickSetupProvider === "telegram"
                      ? "123456:ABC-DEF..."
                      : "ghp_... or github_pat_..."
                }
                value={quickSecret}
                onChange={(e) => setQuickSecret(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {quickSetupProvider === "discord"
                  ? "Channel Label (optional)"
                  : quickSetupProvider === "telegram"
                    ? "Default Chat ID (optional)"
                    : "Default Repository (owner/repo, optional)"}
              </label>
              <input
                type="text"
                placeholder={
                  quickSetupProvider === "discord"
                    ? "#alerts"
                    : quickSetupProvider === "telegram"
                      ? "e.g. 123456789"
                      : "e.g. owner/repo"
                }
                value={quickTarget}
                onChange={(e) => setQuickTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busyId === `quick:${quickSetupProvider}`}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              Save Connection
            </button>
            <button
              type="button"
              onClick={() => setQuickSetupProvider(null)}
              className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {showRestForm && (
        <form
          onSubmit={(e) => void handleCreateLiveRest(e)}
          className="space-y-4 rounded-xl border bg-white p-5 shadow-xs"
        >
          <h3 className="font-semibold text-gray-900">
            Configure Live Custom REST API
          </h3>
          <div className="space-y-3 rounded-lg border border-dashed bg-gray-50 p-3">
            <p className="text-xs font-medium text-gray-700">
              Quick Import: Paste cURL / fetch() from Chrome DevTools or OpenAPI Spec
            </p>
            <textarea
              rows={3}
              placeholder="Paste 'Copy as cURL' or 'Copy as fetch' from Chrome DevTools, or OpenAPI JSON..."
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              className="w-full rounded-lg border bg-white px-3 py-2 font-mono text-xs"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleParseSnippet}
                disabled={!importInput.trim()}
                className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-100 disabled:opacity-50"
              >
                Parse cURL / Snippet
              </button>
              <input
                type="url"
                placeholder="Or OpenAPI JSON URL (https://.../openapi.json)"
                value={openApiUrl}
                onChange={(e) => setOpenApiUrl(e.target.value)}
                className="min-w-[220px] flex-1 rounded-lg border bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleFetchOpenApi()}
                disabled={busyId === "import:openapi" || !openApiUrl.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-100 disabled:opacity-50"
              >
                {busyId === "import:openapi" && <Loader size="xs" />}
                Fetch OpenAPI
              </button>
            </div>
            {restEndpoints.length > 0 && (
              <p className="text-xs text-emerald-700">
                Ready to save {restEndpoints.length} discovered endpoint(s):{" "}
                {restEndpoints
                  .slice(0, 4)
                  .map((e) => `${e.method} ${e.path}`)
                  .join(", ")}
                {restEndpoints.length > 4 ? " ..." : ""}
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-gray-700">
                Connection Name
              </label>
              <input
                type="text"
                required
                value={restName}
                onChange={(e) => setRestName(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                Base URL (HTTPS)
              </label>
              <input
                type="url"
                required
                value={restBaseUrl}
                onChange={(e) => setRestBaseUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                Authentication
              </label>
              <select
                value={restAuthType}
                onChange={(e) =>
                  setRestAuthType(e.target.value as "none" | "bearer" | "api_key")
                }
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="none">None (Public API)</option>
                <option value="bearer">Bearer Token</option>
                <option value="api_key">API Key Header</option>
              </select>
            </div>
            {restAuthType === "api_key" && (
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Header Name
                </label>
                <input
                  type="text"
                  value={restApiKeyHeader}
                  onChange={(e) => setRestApiKeyHeader(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            )}
            {restAuthType !== "none" && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-gray-700">
                  Secret Token / API Key (encrypted with AES-256-GCM on server)
                </label>
                <input
                  type="password"
                  required
                  value={restSecret}
                  onChange={(e) => setRestSecret(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busyId === "live:custom_rest"}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              Save Connection
            </button>
            <button
              type="button"
              onClick={() => setShowRestForm(false)}
              className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {refreshTokenConnId && (
        <div className="space-y-3 rounded-xl border bg-white p-5 shadow-xs">
          {(() => {
            const conn = integrations.find((i) => i.id === refreshTokenConnId);
            if (!conn) return null;
            return (
              <>
                <h3 className="font-semibold text-gray-900">
                  Refresh Credentials — {conn.name}
                </h3>
                <p className="text-xs text-gray-500">
                  Paste a fresh{" "}
                  {conn.config.authType === "bearer"
                    ? "Bearer Token"
                    : `${String(conn.config.apiKeyHeader ?? "API Key / Cookie")} value`}
                  .
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    placeholder="Paste new token or cookie..."
                    value={refreshTokenValue}
                    onChange={(e) => setRefreshTokenValue(e.target.value)}
                    className="min-w-[260px] flex-1 rounded-lg border px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busyId === `refresh:${conn.id}` || !refreshTokenValue.trim()}
                    onClick={() => void handleRefreshRestToken(conn)}
                    className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRefreshTokenConnId(null);
                      setRefreshTokenValue("");
                    }}
                    className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {activeEndpointsConnId && (
        <div className="space-y-4 rounded-xl border bg-white p-5 shadow-xs">
          {(() => {
            const conn = integrations.find((i) => i.id === activeEndpointsConnId);
            if (!conn) return null;
            const endpoints = Array.isArray(conn.config.endpoints)
              ? (conn.config.endpoints as CustomRestEndpointPreset[])
              : [];
            return (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Endpoints & Live Tester — {conn.name}
                    </h3>
                    <p className="text-xs text-gray-500">
                      Saved endpoints are automatically discoverable by AI Chat.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveEndpointsConnId(null)}
                    className="rounded-lg border px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>

                {endpoints.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {endpoints.map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          setTestMethod(ep.method);
                          setTestPath(ep.path);
                          setTestBody(
                            ep.sampleBody
                              ? JSON.stringify(ep.sampleBody, null, 2)
                              : "",
                          );
                          setTestResponse(null);
                        }}
                        className="flex items-start justify-between rounded-lg border bg-gray-50 p-2.5 text-left text-xs hover:bg-gray-100"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900">
                            <span className="mr-1.5 rounded bg-gray-900 px-1.5 py-0.5 text-[10px] text-white">
                              {ep.method}
                            </span>
                            {ep.path}
                          </p>
                          {ep.requiredFields && ep.requiredFields.length > 0 && (
                            <p className="mt-1 truncate text-[11px] text-gray-500">
                              Fields: {ep.requiredFields.join(", ")}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-2 rounded-lg border bg-gray-50 p-3">
                  <p className="text-xs font-medium text-gray-700">
                    Add Endpoint via cURL / fetch()
                  </p>
                  <textarea
                    rows={2}
                    placeholder="Paste another 'Copy as cURL' or 'Copy as fetch' for this API..."
                    value={appendSnippet}
                    onChange={(e) => setAppendSnippet(e.target.value)}
                    className="w-full rounded-lg border bg-white px-3 py-2 font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={!appendSnippet.trim()}
                    onClick={() => void handleAppendEndpointToConn(conn)}
                    className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-100 disabled:opacity-50"
                  >
                    Add Endpoint Preset
                  </button>
                </div>

                <div className="space-y-3 border-t pt-3">
                  <p className="text-xs font-semibold text-gray-800">
                    Quick Test Runner
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={testMethod}
                      onChange={(e) =>
                        setTestMethod(
                          e.target.value as "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
                        )
                      }
                      className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                      <option value="PATCH">PATCH</option>
                      <option value="DELETE">DELETE</option>
                    </select>
                    <input
                      type="text"
                      value={testPath}
                      onChange={(e) => setTestPath(e.target.value)}
                      placeholder="/api/..."
                      className="min-w-[200px] flex-1 rounded-lg border px-3 py-1.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === `exec:${conn.id}`}
                      onClick={() => void handleRunEndpointTest(conn.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                      {busyId === `exec:${conn.id}` && (
                        <Loader size="xs" className="text-white" />
                      )}
                      Run Request
                    </button>
                  </div>
                  {testMethod !== "GET" && testMethod !== "DELETE" && (
                    <textarea
                      rows={4}
                      value={testBody}
                      onChange={(e) => setTestBody(e.target.value)}
                      placeholder='{"key": "value"}'
                      className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
                    />
                  )}
                  {testResponse && (
                    <pre className="max-h-60 overflow-auto rounded-lg bg-zinc-900 p-3 text-xs text-zinc-100">
                      {testResponse}
                    </pre>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {showSlackWebhook && (
        <form
          onSubmit={(e) => void handleCreateSlackWebhook(e)}
          className="space-y-4 rounded-xl border bg-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-900">
              Connect Slack (Webhook or Bot Token)
            </h3>
            <div className="inline-flex rounded-lg border bg-gray-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSlackAuthMode("webhook")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  slackAuthMode === "webhook"
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-600"
                }`}
              >
                Incoming Webhook
              </button>
              <button
                type="button"
                onClick={() => setSlackAuthMode("bot_token")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  slackAuthMode === "bot_token"
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-600"
                }`}
              >
                Bot Token (xoxb-)
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-500">
            Slack OAuth requires an HTTPS redirect URL (like production Vercel).
            For local testing on <code>localhost</code>, use an Incoming Webhook
            or paste your Slack App&apos;s Bot User OAuth Token (<code>xoxb-...</code>).
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {slackAuthMode === "webhook" ? (
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Webhook URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://hooks.slack.com/services/..."
                  value={slackWebhookUrl}
                  onChange={(e) => setSlackWebhookUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Bot User OAuth Token
                </label>
                <input
                  type="password"
                  required
                  placeholder="xoxb-..."
                  value={slackBotToken}
                  onChange={(e) => setSlackBotToken(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-700">
                Default Channel
              </label>
              <input
                type="text"
                value={slackChannel}
                onChange={(e) => setSlackChannel(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busyId === "webhook:slack"}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              {slackAuthMode === "bot_token" ? "Save Bot Token" : "Save Webhook"}
            </button>
            <button
              type="button"
              onClick={() => setShowSlackWebhook(false)}
              className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <Loader centered label="Loading integrations" />}
    </div>
  );
}
