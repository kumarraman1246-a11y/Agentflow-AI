import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high";

export interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  customerId: string | null;
  customerName: string | null;
  customerCompany: string | null;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TasksState {
  items: TaskRow[];
  loading: boolean;
  refreshing: boolean;
  submitting: boolean;
  updatingId: string | null;
  deletingId: string | null;
  hasLoaded: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  error: string | null;
}

const initialState: TasksState = {
  items: [],
  loading: true,
  refreshing: false,
  submitting: false,
  updatingId: null,
  deletingId: null,
  hasLoaded: false,
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  error: null,
};

export const fetchTasks = createAsyncThunk<
  {
    tasks: TaskRow[];
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  },
  {
    page: number;
    limit: number;
    status?: string;
    priority?: string;
    search?: string;
  },
  { rejectValue: string }
>(
  "tasks/fetchTasks",
  async ({ page, limit, status, priority, search }, { rejectWithValue }) => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(search ? { search } : {}),
      });
      const res = await fetch(`/api/tasks?${params.toString()}`);
      const data = (await res.json()) as {
        success?: boolean;
        tasks?: TaskRow[];
        pagination?: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
        error?: string;
      };
      if (!res.ok || !data.success) {
        return rejectWithValue(data.error ?? "Failed to load tasks.");
      }
      return { tasks: data.tasks ?? [], pagination: data.pagination };
    } catch {
      return rejectWithValue("Failed to load tasks.");
    }
  },
);

export const createTask = createAsyncThunk<
  TaskRow,
  {
    title: string;
    description?: string;
    priority: TaskPriority;
    customerId?: string;
    dueAt?: string;
  },
  { rejectValue: string }
>("tasks/createTask", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      success?: boolean;
      task?: TaskRow;
      error?: string;
    };
    if (!res.ok || !data.success || !data.task) {
      return rejectWithValue(data.error ?? "Failed to create task.");
    }
    return data.task;
  } catch {
    return rejectWithValue("Network error while creating task.");
  }
});

export const updateTask = createAsyncThunk<
  TaskRow,
  {
    taskId: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    title?: string;
    description?: string | null;
    dueAt?: string | null;
  },
  { rejectValue: string }
>("tasks/updateTask", async ({ taskId, ...patch }, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as {
      success?: boolean;
      task?: TaskRow;
      error?: string;
    };
    if (!res.ok || !data.success || !data.task) {
      return rejectWithValue(data.error ?? "Failed to update task.");
    }
    return data.task;
  } catch {
    return rejectWithValue("Network error while updating task.");
  }
});

export const deleteTask = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("tasks/deleteTask", async (taskId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    const data = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to delete task.");
    }
    return taskId;
  } catch {
    return rejectWithValue("Network error while deleting task.");
  }
});

const tasksSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    setTasksPage(state, action: { payload: number }) {
      state.page = action.payload;
    },
    setTasksLimit(state, action: { payload: number }) {
      state.limit = action.payload;
      state.page = 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        if (!state.hasLoaded) {
          state.loading = true;
        }
        state.refreshing = true;
        state.error = null;
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.hasLoaded = true;
        state.items = action.payload.tasks;
        if (action.payload.pagination) {
          state.total = action.payload.pagination.total;
          state.totalPages = action.payload.pagination.totalPages;
        }
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.error = action.payload ?? "Failed to load tasks.";
      })
      .addCase(createTask.pending, (state) => {
        state.submitting = true;
      })
      .addCase(createTask.fulfilled, (state) => {
        state.submitting = false;
      })
      .addCase(createTask.rejected, (state) => {
        state.submitting = false;
      })
      .addCase(updateTask.pending, (state, action) => {
        state.updatingId = action.meta.arg.taskId;
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        state.updatingId = null;
        state.items = state.items.map((t) =>
          t.id === action.payload.id ? action.payload : t,
        );
      })
      .addCase(updateTask.rejected, (state) => {
        state.updatingId = null;
      })
      .addCase(deleteTask.pending, (state, action) => {
        state.deletingId = action.meta.arg;
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.deletingId = null;
        state.items = state.items.filter((t) => t.id !== action.payload);
        state.total = Math.max(0, state.total - 1);
      })
      .addCase(deleteTask.rejected, (state) => {
        state.deletingId = null;
      });
  },
});

export const { setTasksPage, setTasksLimit } = tasksSlice.actions;
export default tasksSlice.reducer;

