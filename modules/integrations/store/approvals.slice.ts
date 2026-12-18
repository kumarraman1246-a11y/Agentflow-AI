import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface PendingApprovalItem {
  id: string;
  toolCallId: string;
  toolName: string;
  status: string;
  conversationId: string;
  threadId: string | null;
  preview: {
    toolName?: string;
    description?: string;
    riskLevel?: string;
    category?: string;
    arguments?: Record<string, unknown>;
  } | null;
  expiresAt: string;
  createdAt: string;
  source: "workflow" | "agent_chat";
  executionId: string | null;
  workflowId: string | null;
  workflowName: string | null;
  nodeId: string | null;
}

export interface ApprovalsState {
  items: PendingApprovalItem[];
  loading: boolean;
  refreshing: boolean;
  hasLoaded: boolean;
  busyId: string | null;
  banner: { type: "success" | "error"; text: string } | null;
}

const initialState: ApprovalsState = {
  items: [],
  loading: true,
  refreshing: false,
  hasLoaded: false,
  busyId: null,
  banner: null,
};

export const fetchApprovals = createAsyncThunk<
  PendingApprovalItem[],
  void,
  { rejectValue: string }
>("approvals/fetchApprovals", async (_, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/approvals");
    const data = (await res.json()) as {
      success: boolean;
      approvals?: PendingApprovalItem[];
      error?: string;
    };
    if (!data.success) {
      return rejectWithValue(data.error ?? "Failed to load pending approvals.");
    }
    return data.approvals ?? [];
  } catch {
    return rejectWithValue("Failed to load pending approvals.");
  }
});

export const resolveApproval = createAsyncThunk<
  string,
  { item: PendingApprovalItem; decision: "approve" | "reject" },
  { rejectValue: string }
>("approvals/resolveApproval", async ({ item, decision }, { rejectWithValue }) => {
  try {
    let res: Response;
    if (item.source === "workflow" && item.executionId) {
      const endpoint =
        decision === "approve"
          ? `/api/workflows/executions/${item.executionId}/resume`
          : `/api/workflows/executions/${item.executionId}/reject`;
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId: item.id }),
      });
    } else {
      res = await fetch(`/api/agents/approvals/${item.id}/${decision}`, {
        method: "POST",
      });
    }

    const data = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? `Failed to ${decision} request.`);
    }

    return decision === "approve"
      ? item.source === "workflow"
        ? "Approved and queued workflow resumption."
        : "Approved and resumed AI agent execution."
      : "Action rejected.";
  } catch {
    return rejectWithValue(`Failed to ${decision} request.`);
  }
});

const approvalsSlice = createSlice({
  name: "approvals",
  initialState,
  reducers: {
    clearApprovalsBanner(state) {
      state.banner = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApprovals.pending, (state) => {
        if (!state.hasLoaded) {
          state.loading = true;
        }
        state.refreshing = true;
      })
      .addCase(fetchApprovals.fulfilled, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.hasLoaded = true;
        state.items = action.payload;
      })
      .addCase(fetchApprovals.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.banner = {
          type: "error",
          text: action.payload ?? "Failed to load pending approvals.",
        };
      })
      .addCase(resolveApproval.pending, (state, action) => {
        state.busyId = action.meta.arg.item.id;
        state.banner = null;
      })
      .addCase(resolveApproval.fulfilled, (state, action) => {
        state.busyId = null;
        state.banner = { type: "success", text: action.payload };
      })
      .addCase(resolveApproval.rejected, (state, action) => {
        state.busyId = null;
        state.banner = {
          type: "error",
          text: action.payload ?? "Failed to process approval.",
        };
      });
  },
});

export const { clearApprovalsBanner } = approvalsSlice.actions;
export default approvalsSlice.reducer;
