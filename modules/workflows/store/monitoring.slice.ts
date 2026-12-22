import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export type MonitoringRange = "24h" | "7d" | "30d";

export interface MonitoringSummary {
  range: MonitoringRange;
  kpis: {
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    cancelledExecutions: number;
    runningWorkflows: number;
    averageExecutionTimeMs: number;
    successRate: number;
  };
  agentActivity: {
    totalAgentRuns: number;
    completedAgentRuns: number;
    failedAgentRuns: number;
    totalModelCalls: number;
    totalTokens: number;
    promptTokens: number;
    completionTokens: number;
    averageModelLatencyMs: number;
  };
  toolUsage: Array<{
    toolName: string;
    total: number;
    completed: number;
    failed: number;
  }>;
  recentErrors: Array<{
    id: string;
    source: "workflow" | "node" | "tool";
    executionId?: string;
    nodeId?: string;
    toolName?: string;
    category: string;
    message: string;
    occurredAt: string;
  }>;
}

export interface ExecutionListItem {
  id: string;
  workflow_id: string;
  workflow_version: number;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface ExecutionLogRow {
  id: string;
  node_id: string | null;
  node_type: string | null;
  event_type: string;
  level: "info" | "warn" | "error";
  message: string;
  error_category: string | null;
  metadata: Record<string, unknown> | null;
  duration_ms: number | null;
  created_at: string;
}

export interface NodeExecutionRow {
  id: string;
  node_id: string;
  node_type: string;
  status: string;
  attempts: number;
  max_attempts: number;
  idempotency_key: string | null;
  duration_ms: number | null;
  error: {
    code?: string;
    message?: string;
    category?: string;
    recoverable?: boolean;
  } | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface ModelUsageRow {
  id: string;
  node_id: string | null;
  provider: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  duration_ms: number;
  status: string;
  created_at: string;
}

export interface ExecutionDetailPayload {
  execution: {
    id: string;
    workflowId: string;
    workflowVersion: number;
    status: string;
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
    nodeExecutions: NodeExecutionRow[];
  };
  logs: ExecutionLogRow[];
  modelUsage: ModelUsageRow[];
}

export interface MonitoringState {
  summary: MonitoringSummary | null;
  executions: ExecutionListItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  loadingDashboard: boolean;
  refreshingDashboard: boolean;
  actionExecutionId: string | null;
  detail: ExecutionDetailPayload | null;
  loadingDetail: boolean;
  actingDetail: boolean;
}

const initialState: MonitoringState = {
  summary: null,
  executions: [],
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  loadingDashboard: true,
  refreshingDashboard: false,
  actionExecutionId: null,
  detail: null,
  loadingDetail: true,
  actingDetail: false,
};

export const fetchMonitoringData = createAsyncThunk<
  {
    summary: MonitoringSummary | null;
    executions: ExecutionListItem[];
    total: number;
  },
  {
    range: MonitoringRange;
    statusFilter?: string;
    page?: number;
    limit?: number;
  },
  { rejectValue: string }
>(
  "monitoring/fetchMonitoringData",
  async (
    { range, statusFilter, page = 1, limit = 10 },
    { rejectWithValue },
  ) => {
    try {
      const offset = (page - 1) * limit;
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
      });
      if (statusFilter) params.set("status", statusFilter);
      const [summaryRes, execRes] = await Promise.all([
        fetch(`/api/monitoring/summary?range=${range}`),
        fetch(`/api/workflows/executions?${params.toString()}`),
      ]);
      const summaryJson = await summaryRes.json();
      const execJson = await execRes.json();
      return {
        summary:
          summaryRes.ok && summaryJson.success ? summaryJson.summary : null,
        executions:
          execRes.ok && execJson.success ? (execJson.executions ?? []) : [],
        total:
          execRes.ok && execJson.success
            ? Number(execJson.pagination?.total ?? 0)
            : 0,
      };
    } catch {
      return rejectWithValue("Failed to load monitoring data");
    }
  },
);

export const fetchMonitoringSummaryOnly = createAsyncThunk<
  MonitoringSummary | null,
  MonitoringRange
>("monitoring/fetchMonitoringSummaryOnly", async (range) => {
  const res = await fetch(`/api/monitoring/summary?range=${range}`);
  const json = await res.json();
  return res.ok && json.success ? json.summary : null;
});

export const performExecutionAction = createAsyncThunk<
  void,
  { executionId: string; action: "cancel" | "retry" },
  { rejectValue: string }
>(
  "monitoring/performExecutionAction",
  async ({ executionId, action }, { rejectWithValue }) => {
    try {
      const res = await fetch(
        `/api/workflows/executions/${executionId}/${action}`,
        { method: "POST" },
      );
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        return rejectWithValue(data.error || `Failed to ${action} execution`);
      }
    } catch {
      return rejectWithValue(`Failed to ${action} execution`);
    }
  },
);

export const fetchExecutionLogs = createAsyncThunk<
  ExecutionDetailPayload,
  string,
  { rejectValue: string }
>("monitoring/fetchExecutionLogs", async (executionId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/workflows/executions/${executionId}/logs`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error || "Failed to load execution logs");
    }
    return json as ExecutionDetailPayload;
  } catch {
    return rejectWithValue("Failed to load execution logs");
  }
});

const monitoringSlice = createSlice({
  name: "monitoring",
  initialState,
  reducers: {
    setMonitoringPage(state, action: { payload: number }) {
      state.page = action.payload;
    },
    setMonitoringLimit(state, action: { payload: number }) {
      state.limit = action.payload;
      state.page = 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMonitoringData.pending, (state) => {
        if (!state.summary) {
          state.loadingDashboard = true;
        }
        state.refreshingDashboard = true;
      })
      .addCase(fetchMonitoringData.fulfilled, (state, action) => {
        state.loadingDashboard = false;
        state.refreshingDashboard = false;
        if (action.payload.summary) state.summary = action.payload.summary;
        state.executions = action.payload.executions;
        state.total = action.payload.total;
        state.totalPages = Math.max(
          1,
          Math.ceil(action.payload.total / state.limit),
        );
      })
      .addCase(fetchMonitoringData.rejected, (state) => {
        state.loadingDashboard = false;
        state.refreshingDashboard = false;
      })
      .addCase(fetchMonitoringSummaryOnly.fulfilled, (state, action) => {
        if (action.payload) state.summary = action.payload;
      })
      .addCase(performExecutionAction.pending, (state, action) => {
        state.actionExecutionId = action.meta.arg.executionId;
        state.actingDetail = true;
      })
      .addCase(performExecutionAction.fulfilled, (state) => {
        state.actionExecutionId = null;
        state.actingDetail = false;
      })
      .addCase(performExecutionAction.rejected, (state) => {
        state.actionExecutionId = null;
        state.actingDetail = false;
      })
      .addCase(fetchExecutionLogs.pending, (state, action) => {
        state.loadingDetail = true;
        if (state.detail?.execution.id !== action.meta.arg) {
          state.detail = null;
        }
      })
      .addCase(fetchExecutionLogs.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.detail = action.payload;
      })
      .addCase(fetchExecutionLogs.rejected, (state) => {
        state.loadingDetail = false;
      });
  },
});

export const { setMonitoringPage, setMonitoringLimit } =
  monitoringSlice.actions;
export default monitoringSlice.reducer;
