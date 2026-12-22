import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import type { DryRunWorkflowResult } from "@/modules/workflows/engine/workflow-dry-run.service";
import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import type {
  WorkflowSummary,
  WorkflowTriggerMode,
} from "@/modules/workflows/persistence/workflow.repository";

export interface TriggerInfo {
  triggerType: WorkflowTriggerMode;
  cronExpression: string | null;
  webhookSecret: string | null;
}

export interface WorkflowsState {
  items: WorkflowSummary[];
  hasLoaded: boolean;
  creating: boolean;
  savingTrigger: boolean;
  deleting: boolean;
  isSaving: boolean;
  isTesting: boolean;
  isExecuting: boolean;
}

const initialState: WorkflowsState = {
  items: [],
  hasLoaded: false,
  creating: false,
  savingTrigger: false,
  deleting: false,
  isSaving: false,
  isTesting: false,
  isExecuting: false,
};

export const createWorkflow = createAsyncThunk<
  string,
  { workflow: WorkflowDefinition },
  { rejectValue: string }
>("workflows/createWorkflow", async ({ workflow }, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflow }),
    });
    const data = (await res.json()) as { success: boolean; error?: string };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to create workflow.");
    }
    return workflow.id;
  } catch {
    return rejectWithValue("Network error while creating workflow.");
  }
});

export const fetchWorkflowTrigger = createAsyncThunk<
  TriggerInfo | null,
  string
>("workflows/fetchWorkflowTrigger", async (workflowId) => {
  const res = await fetch(`/api/workflows/${workflowId}/trigger`);
  const data = (await res.json()) as {
    success: boolean;
    trigger?: TriggerInfo;
  };
  return data.success && data.trigger ? data.trigger : null;
});

export const updateWorkflowTrigger = createAsyncThunk<
  { workflowId: string; trigger: TriggerInfo },
  {
    workflowId: string;
    triggerType: WorkflowTriggerMode;
    cronExpression: string | null;
    rotateSecret?: boolean;
  },
  { rejectValue: string }
>(
  "workflows/updateWorkflowTrigger",
  async (
    { workflowId, triggerType, cronExpression, rotateSecret },
    { rejectWithValue },
  ) => {
    try {
      const res = await fetch(`/api/workflows/${workflowId}/trigger`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ triggerType, cronExpression, rotateSecret }),
      });
      const data = (await res.json()) as {
        success: boolean;
        trigger?: TriggerInfo;
        error?: string;
      };
      if (!res.ok || !data.success || !data.trigger) {
        return rejectWithValue(data.error ?? "Failed to update trigger.");
      }
      return { workflowId, trigger: data.trigger };
    } catch {
      return rejectWithValue("Network error while updating trigger.");
    }
  },
);

export const deleteWorkflowById = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("workflows/deleteWorkflowById", async (workflowId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/workflows/${workflowId}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { success: boolean; error?: string };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to delete workflow.");
    }
    return workflowId;
  } catch {
    return rejectWithValue("Network error while deleting workflow.");
  }
});

export const saveWorkflowDefinition = createAsyncThunk<
  WorkflowDefinition | undefined,
  { workflow: WorkflowDefinition },
  { rejectValue: string }
>("workflows/saveWorkflowDefinition", async ({ workflow }, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/workflows/${workflow.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflow }),
    });
    const data = (await res.json()) as {
      success: boolean;
      workflow?: WorkflowDefinition;
      error?: string;
    };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to save workflow.");
    }
    return data.workflow;
  } catch {
    return rejectWithValue("Network error while saving workflow.");
  }
});

export const testWorkflowDefinition = createAsyncThunk<
  DryRunWorkflowResult & { success?: boolean; error?: string },
  { workflow: WorkflowDefinition; triggerInput: Record<string, unknown> },
  { rejectValue: string }
>(
  "workflows/testWorkflowDefinition",
  async ({ workflow, triggerInput }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/workflows/${workflow.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow, triggerInput }),
      });
      return (await res.json()) as DryRunWorkflowResult & {
        success?: boolean;
        error?: string;
      };
    } catch {
      return rejectWithValue("Failed to run dry-run test.");
    }
  },
);

export const executeWorkflowDefinition = createAsyncThunk<
  { executionId: string; status: string },
  {
    workflowId: string;
    conversationId: string;
    triggerInput?: Record<string, unknown>;
  },
  { rejectValue: string }
>(
  "workflows/executeWorkflowDefinition",
  async ({ workflowId, conversationId, triggerInput }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          triggerInput: triggerInput ?? {},
        }),
      });
      const data = (await res.json()) as {
        success: boolean;
        executionId?: string;
        status?: string;
        error?: string;
      };
      if (!res.ok || !data.success || !data.executionId) {
        return rejectWithValue(data.error ?? "Failed to execute workflow.");
      }
      return {
        executionId: data.executionId,
        status: data.status ?? "pending",
      };
    } catch {
      return rejectWithValue("Network error while executing workflow.");
    }
  },
);

const workflowsSlice = createSlice({
  name: "workflows",
  initialState,
  reducers: {
    setWorkflows(state, action: { payload: WorkflowSummary[] }) {
      state.items = action.payload;
      state.hasLoaded = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createWorkflow.pending, (state) => {
        state.creating = true;
      })
      .addCase(createWorkflow.fulfilled, (state) => {
        state.creating = false;
      })
      .addCase(createWorkflow.rejected, (state) => {
        state.creating = false;
      })
      .addCase(updateWorkflowTrigger.pending, (state) => {
        state.savingTrigger = true;
      })
      .addCase(updateWorkflowTrigger.fulfilled, (state, action) => {
        state.savingTrigger = false;
        state.items = state.items.map((w) =>
          w.id === action.payload.workflowId
            ? {
                ...w,
                triggerType: action.payload.trigger.triggerType,
                cronExpression: action.payload.trigger.cronExpression,
              }
            : w,
        );
      })
      .addCase(updateWorkflowTrigger.rejected, (state) => {
        state.savingTrigger = false;
      })
      .addCase(deleteWorkflowById.pending, (state) => {
        state.deleting = true;
      })
      .addCase(deleteWorkflowById.fulfilled, (state, action) => {
        state.deleting = false;
        state.items = state.items.filter((w) => w.id !== action.payload);
      })
      .addCase(deleteWorkflowById.rejected, (state) => {
        state.deleting = false;
      })
      .addCase(saveWorkflowDefinition.pending, (state) => {
        state.isSaving = true;
      })
      .addCase(saveWorkflowDefinition.fulfilled, (state) => {
        state.isSaving = false;
      })
      .addCase(saveWorkflowDefinition.rejected, (state) => {
        state.isSaving = false;
      })
      .addCase(testWorkflowDefinition.pending, (state) => {
        state.isTesting = true;
      })
      .addCase(testWorkflowDefinition.fulfilled, (state) => {
        state.isTesting = false;
      })
      .addCase(testWorkflowDefinition.rejected, (state) => {
        state.isTesting = false;
      })
      .addCase(executeWorkflowDefinition.pending, (state) => {
        state.isExecuting = true;
      })
      .addCase(executeWorkflowDefinition.fulfilled, (state) => {
        state.isExecuting = false;
      })
      .addCase(executeWorkflowDefinition.rejected, (state) => {
        state.isExecuting = false;
      });
  },
});

export const { setWorkflows } = workflowsSlice.actions;
export default workflowsSlice.reducer;
