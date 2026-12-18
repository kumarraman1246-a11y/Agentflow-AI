import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type {
  IntegrationProviderDescriptor,
  IntegrationSummary,
} from "@/modules/integrations/core/integration.types";
import type { importApiSnippet } from "@/modules/integrations/custom-rest/api-importer";

export interface IntegrationsState {
  items: IntegrationSummary[];
  catalog: IntegrationProviderDescriptor[];
  loading: boolean;
  refreshing: boolean;
  busyId: string | null;
  banner: { type: "success" | "error"; text: string } | null;
}

const initialState: IntegrationsState = {
  items: [],
  catalog: [],
  loading: true,
  refreshing: false,
  busyId: null,
  banner: null,
};

export const fetchIntegrations = createAsyncThunk<
  {
    integrations: IntegrationSummary[];
    catalog: IntegrationProviderDescriptor[];
  },
  void,
  { rejectValue: string }
>("integrations/fetchIntegrations", async (_, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/integrations");
    const data = (await res.json()) as {
      success: boolean;
      integrations?: IntegrationSummary[];
      catalog?: IntegrationProviderDescriptor[];
      error?: string;
    };
    if (!data.success) {
      return rejectWithValue(data.error ?? "Failed to load integrations.");
    }
    return {
      integrations: data.integrations ?? [],
      catalog: data.catalog ?? [],
    };
  } catch {
    return rejectWithValue("Failed to load integrations.");
  }
});

export const createIntegration = createAsyncThunk<
  string,
  {
    busyKey: string;
    successMessage: string;
    body: Record<string, unknown>;
  },
  { rejectValue: string }
>("integrations/createIntegration", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload.body),
    });
    const data = (await res.json()) as { success: boolean; error?: string };
    if (!data.success) {
      return rejectWithValue(data.error ?? "Connection failed.");
    }
    return payload.successMessage;
  } catch {
    return rejectWithValue("Connection failed.");
  }
});

export const testIntegration = createAsyncThunk<
  { ok: boolean; message: string },
  string,
  { rejectValue: string }
>("integrations/testIntegration", async (integrationId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/integrations/${integrationId}/test`, {
      method: "POST",
    });
    const data = (await res.json()) as {
      success: boolean;
      result?: { ok: boolean; message: string };
      error?: string;
    };
    return {
      ok: data.success,
      message: data.result?.message ?? data.error ?? "Connection test completed.",
    };
  } catch {
    return rejectWithValue("Connection test failed.");
  }
});

export const deleteIntegration = createAsyncThunk<
  void,
  string,
  { rejectValue: string }
>("integrations/deleteIntegration", async (integrationId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/integrations/${integrationId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      return rejectWithValue("Failed to disconnect integration.");
    }
  } catch {
    return rejectWithValue("Failed to disconnect integration.");
  }
});

export const updateIntegration = createAsyncThunk<
  string,
  {
    integrationId: string;
    busyKey: string;
    successMessage: string;
    body: Record<string, unknown>;
  },
  { rejectValue: string }
>("integrations/updateIntegration", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/integrations/${payload.integrationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload.body),
    });
    const data = (await res.json()) as { success: boolean; error?: string };
    if (!data.success) {
      return rejectWithValue(data.error ?? "Failed to update integration.");
    }
    return payload.successMessage;
  } catch {
    return rejectWithValue("Failed to update integration.");
  }
});

export const importOpenApiSpec = createAsyncThunk<
  ReturnType<typeof importApiSnippet>,
  string,
  { rejectValue: string }
>("integrations/importOpenApiSpec", async (url, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/integrations/import-openapi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = (await res.json()) as {
      success: boolean;
      imported?: ReturnType<typeof importApiSnippet>;
      error?: string;
    };
    if (!data.success || !data.imported) {
      return rejectWithValue(data.error ?? "OpenAPI import failed.");
    }
    return data.imported;
  } catch {
    return rejectWithValue("OpenAPI import failed.");
  }
});

export const executeIntegrationEndpoint = createAsyncThunk<
  string,
  {
    integrationId: string;
    method: string;
    path: string;
    body?: unknown;
  },
  { rejectValue: string }
>(
  "integrations/executeIntegrationEndpoint",
  async ({ integrationId, method, path, body }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/integrations/${integrationId}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, path, body }),
      });
      const data = (await res.json()) as {
        success: boolean;
        result?: unknown;
        error?: string;
      };
      return JSON.stringify(data.result ?? data, null, 2);
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to execute request.",
      );
    }
  },
);

const integrationsSlice = createSlice({
  name: "integrations",
  initialState,
  reducers: {
    setIntegrationsBanner(
      state,
      action: { payload: { type: "success" | "error"; text: string } | null },
    ) {
      state.banner = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchIntegrations.pending, (state) => {
        if (state.items.length === 0 && state.catalog.length === 0) {
          state.loading = true;
        }
        state.refreshing = true;
      })
      .addCase(fetchIntegrations.fulfilled, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.items = action.payload.integrations;
        state.catalog = action.payload.catalog;
      })
      .addCase(fetchIntegrations.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.banner = {
          type: "error",
          text: action.payload ?? "Failed to load integrations.",
        };
      })
      .addCase(createIntegration.pending, (state, action) => {
        state.busyId = action.meta.arg.busyKey;
        state.banner = null;
      })
      .addCase(createIntegration.fulfilled, (state, action) => {
        state.busyId = null;
        state.banner = { type: "success", text: action.payload };
      })
      .addCase(createIntegration.rejected, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "error",
          text: action.payload ?? "Connection failed.",
        };
      })
      .addCase(testIntegration.pending, (state, action) => {
        state.busyId = `test:${action.meta.arg}`;
        state.banner = null;
      })
      .addCase(testIntegration.fulfilled, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: action.payload.ok ? "success" : "error",
          text: action.payload.message,
        };
      })
      .addCase(testIntegration.rejected, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "error",
          text: action.payload ?? "Connection test failed.",
        };
      })
      .addCase(deleteIntegration.pending, (state, action) => {
        state.busyId = `del:${action.meta.arg}`;
        state.banner = null;
      })
      .addCase(deleteIntegration.fulfilled, (state) => {
        state.busyId = null;
        state.banner = { type: "success", text: "Integration disconnected." };
      })
      .addCase(deleteIntegration.rejected, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "error",
          text: action.payload ?? "Failed to disconnect integration.",
        };
      })
      .addCase(updateIntegration.pending, (state, action) => {
        state.busyId = action.meta.arg.busyKey;
        state.banner = null;
      })
      .addCase(updateIntegration.fulfilled, (state, action) => {
        state.busyId = null;
        state.banner = { type: "success", text: action.payload };
      })
      .addCase(updateIntegration.rejected, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "error",
          text: action.payload ?? "Failed to update integration.",
        };
      })
      .addCase(importOpenApiSpec.pending, (state) => {
        state.busyId = "import:openapi";
        state.banner = null;
      })
      .addCase(importOpenApiSpec.fulfilled, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "success",
          text: `Imported ${action.payload.endpoints.length} endpoint(s) from OpenAPI spec.`,
        };
      })
      .addCase(importOpenApiSpec.rejected, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "error",
          text: action.payload ?? "OpenAPI import failed.",
        };
      })
      .addCase(executeIntegrationEndpoint.pending, (state, action) => {
        state.busyId = `exec:${action.meta.arg.integrationId}`;
      })
      .addCase(executeIntegrationEndpoint.fulfilled, (state) => {
        state.busyId = null;
      })
      .addCase(executeIntegrationEndpoint.rejected, (state) => {
        state.busyId = null;
      });
  },
});

export const { setIntegrationsBanner } = integrationsSlice.actions;
export default integrationsSlice.reducer;
