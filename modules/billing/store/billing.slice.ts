import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { WorkspacePlanId } from "@/modules/billing/plans";

export interface BillingUsageResponse {
  workspace: {
    id: string;
    name: string;
    role: string;
    plan: WorkspacePlanId;
  };
  periodStart: string;
  usage: {
    monthlyTokens: number;
    promptTokens: number;
    completionTokens: number;
    aiRequests: number;
    monthlyWorkflowRuns: number;
    storageBytes: number;
    documentCount: number;
  };
  limits: {
    monthlyTokens: number;
    monthlyWorkflowRuns: number;
    storageMb: number;
  };
  modelBreakdown: Array<{
    provider: string;
    model: string;
    totalTokens: number;
    requests: number;
  }>;
}

export interface BillingState {
  data: BillingUsageResponse | null;
  loading: boolean;
  updatingPlan: boolean;
}

const initialState: BillingState = {
  data: null,
  loading: false,
  updatingPlan: false,
};

export const fetchBillingUsage = createAsyncThunk<
  BillingUsageResponse,
  string | undefined,
  { rejectValue: string }
>("billing/fetchUsage", async (workspaceId, { rejectWithValue }) => {
  try {
    const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : "";
    const res = await fetch(`/api/billing/usage${query}`);
    const json = (await res.json()) as BillingUsageResponse & {
      success?: boolean;
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to load usage metrics.");
    }
    return json;
  } catch {
    return rejectWithValue("Failed to load usage metrics.");
  }
});

export const updateWorkspacePlan = createAsyncThunk<
  WorkspacePlanId,
  { workspaceId: string; plan: WorkspacePlanId },
  { rejectValue: string }
>("billing/updatePlan", async ({ workspaceId, plan }, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/billing/usage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, plan }),
    });
    const json = (await res.json()) as {
      success?: boolean;
      plan?: WorkspacePlanId;
      error?: string;
    };
    if (!res.ok || !json.success || !json.plan) {
      return rejectWithValue(json.error ?? "Failed to update workspace plan.");
    }
    return json.plan;
  } catch {
    return rejectWithValue("Failed to update workspace plan.");
  }
});

const billingSlice = createSlice({
  name: "billing",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBillingUsage.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchBillingUsage.fulfilled, (state, action) => {
        state.loading = false;
        state.data = action.payload;
      })
      .addCase(fetchBillingUsage.rejected, (state) => {
        state.loading = false;
      })
      .addCase(updateWorkspacePlan.pending, (state) => {
        state.updatingPlan = true;
      })
      .addCase(updateWorkspacePlan.fulfilled, (state, action) => {
        state.updatingPlan = false;
        if (state.data) {
          state.data.workspace.plan = action.payload;
        }
      })
      .addCase(updateWorkspacePlan.rejected, (state) => {
        state.updatingPlan = false;
      });
  },
});

export default billingSlice.reducer;
