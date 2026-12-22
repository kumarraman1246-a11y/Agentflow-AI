import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface WebhookLogItem {
  id: string;
  workflowId: string;
  workflowName: string;
  statusCode: number;
  requestHeaders: Record<string, unknown>;
  requestBody: unknown;
  responseBody: unknown;
  executionId: string | null;
  durationMs: number;
  ipAddress: string | null;
  createdAt: string;
}

export interface DeveloperState {
  apiKeys: ApiKeyItem[];
  loadingKeys: boolean;
  creatingKey: boolean;
  webhookLogs: WebhookLogItem[];
  loadingLogs: boolean;
  logsPage: number;
  logsTotalPages: number;
  logsTotal: number;
}

const initialState: DeveloperState = {
  apiKeys: [],
  loadingKeys: false,
  creatingKey: false,
  webhookLogs: [],
  loadingLogs: false,
  logsPage: 1,
  logsTotalPages: 1,
  logsTotal: 0,
};

export const fetchApiKeys = createAsyncThunk<
  ApiKeyItem[],
  string,
  { rejectValue: string }
>("developer/fetchApiKeys", async (workspaceId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/workspaces/${workspaceId}/api-keys`);
    const json = (await res.json()) as {
      success?: boolean;
      apiKeys?: ApiKeyItem[];
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to load API keys.");
    }
    return json.apiKeys ?? [];
  } catch {
    return rejectWithValue("Failed to load API keys.");
  }
});

export const createApiKey = createAsyncThunk<
  { apiKey: ApiKeyItem; plaintextKey: string },
  {
    workspaceId: string;
    name: string;
    scopes: string[];
    expiresInDays?: number | null;
  },
  { rejectValue: string }
>("developer/createApiKey", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch(
      `/api/workspaces/${payload.workspaceId}/api-keys`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: payload.name,
          scopes: payload.scopes,
          expiresInDays: payload.expiresInDays ?? null,
        }),
      },
    );
    const json = (await res.json()) as {
      success?: boolean;
      apiKey?: ApiKeyItem;
      plaintextKey?: string;
      error?: string;
    };
    if (!res.ok || !json.success || !json.apiKey || !json.plaintextKey) {
      return rejectWithValue(json.error ?? "Failed to create API key.");
    }
    return { apiKey: json.apiKey, plaintextKey: json.plaintextKey };
  } catch {
    return rejectWithValue("Failed to create API key.");
  }
});

export const revokeApiKey = createAsyncThunk<
  string,
  { workspaceId: string; keyId: string },
  { rejectValue: string }
>("developer/revokeApiKey", async ({ workspaceId, keyId }, { rejectWithValue }) => {
  try {
    const res = await fetch(
      `/api/workspaces/${workspaceId}/api-keys/${keyId}`,
      { method: "DELETE" },
    );
    const json = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to revoke API key.");
    }
    return keyId;
  } catch {
    return rejectWithValue("Failed to revoke API key.");
  }
});

export const fetchWebhookLogs = createAsyncThunk<
  {
    logs: WebhookLogItem[];
    page: number;
    totalPages: number;
    total: number;
  },
  { page?: number; status?: string },
  { rejectValue: string }
>(
  "developer/fetchWebhookLogs",
  async ({ page = 1, status = "all" }, { rejectWithValue }) => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        status,
      });
      const res = await fetch(`/api/webhooks/logs?${params.toString()}`);
      const json = (await res.json()) as {
        success?: boolean;
        logs?: WebhookLogItem[];
        page?: number;
        totalPages?: number;
        total?: number;
        error?: string;
      };
      if (!res.ok || !json.success) {
        return rejectWithValue(json.error ?? "Failed to load webhook logs.");
      }
      return {
        logs: json.logs ?? [],
        page: json.page ?? 1,
        totalPages: json.totalPages ?? 1,
        total: json.total ?? 0,
      };
    } catch {
      return rejectWithValue("Failed to load webhook logs.");
    }
  },
);

const developerSlice = createSlice({
  name: "developer",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchApiKeys.pending, (state) => {
        state.loadingKeys = true;
      })
      .addCase(fetchApiKeys.fulfilled, (state, action) => {
        state.loadingKeys = false;
        state.apiKeys = action.payload;
      })
      .addCase(fetchApiKeys.rejected, (state) => {
        state.loadingKeys = false;
      })
      .addCase(createApiKey.pending, (state) => {
        state.creatingKey = true;
      })
      .addCase(createApiKey.fulfilled, (state, action) => {
        state.creatingKey = false;
        state.apiKeys = [action.payload.apiKey, ...state.apiKeys];
      })
      .addCase(createApiKey.rejected, (state) => {
        state.creatingKey = false;
      })
      .addCase(revokeApiKey.fulfilled, (state, action) => {
        state.apiKeys = state.apiKeys.map((k) =>
          k.id === action.payload
            ? { ...k, revokedAt: new Date().toISOString() }
            : k,
        );
      })
      .addCase(fetchWebhookLogs.pending, (state) => {
        state.loadingLogs = true;
      })
      .addCase(fetchWebhookLogs.fulfilled, (state, action) => {
        state.loadingLogs = false;
        state.webhookLogs = action.payload.logs;
        state.logsPage = action.payload.page;
        state.logsTotalPages = action.payload.totalPages;
        state.logsTotal = action.payload.total;
      })
      .addCase(fetchWebhookLogs.rejected, (state) => {
        state.loadingLogs = false;
      });
  },
});

export default developerSlice.reducer;
