import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface AuditLogItem {
  id: string;
  workspaceId: string | null;
  actorEmail: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  details: unknown;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditState {
  items: AuditLogItem[];
  loading: boolean;
  page: number;
  totalPages: number;
  total: number;
}

const initialState: AuditState = {
  items: [],
  loading: false,
  page: 1,
  totalPages: 1,
  total: 0,
};

export const fetchAuditLogs = createAsyncThunk<
  {
    logs: AuditLogItem[];
    page: number;
    totalPages: number;
    total: number;
  },
  { page?: number; action?: string; search?: string },
  { rejectValue: string }
>(
  "audit/fetchLogs",
  async ({ page = 1, action = "all", search = "" }, { rejectWithValue }) => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        action,
      });
      if (search.trim()) {
        params.set("search", search.trim());
      }
      const res = await fetch(`/api/audit-logs?${params.toString()}`);
      const json = (await res.json()) as {
        success?: boolean;
        logs?: AuditLogItem[];
        page?: number;
        totalPages?: number;
        total?: number;
        error?: string;
      };
      if (!res.ok || !json.success) {
        return rejectWithValue(json.error ?? "Failed to load audit logs.");
      }
      return {
        logs: json.logs ?? [],
        page: json.page ?? 1,
        totalPages: json.totalPages ?? 1,
        total: json.total ?? 0,
      };
    } catch {
      return rejectWithValue("Failed to load audit logs.");
    }
  },
);

const auditSlice = createSlice({
  name: "audit",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAuditLogs.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAuditLogs.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.logs;
        state.page = action.payload.page;
        state.totalPages = action.payload.totalPages;
        state.total = action.payload.total;
      })
      .addCase(fetchAuditLogs.rejected, (state) => {
        state.loading = false;
      });
  },
});

export default auditSlice.reducer;
