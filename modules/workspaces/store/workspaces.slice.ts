import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface WorkspaceSummaryItem {
  id: string;
  name: string;
  description: string | null;
}

export interface WorkspaceMemberItem {
  id: string;
  userId: string;
  email: string;
  fullName: string | null;
  role: "owner" | "admin" | "member";
  joinedAt: string;
}

export interface WorkspacesState {
  items: WorkspaceSummaryItem[];
  activeWorkspaceId: string;
  members: WorkspaceMemberItem[];
  loading: boolean;
  loadingMembers: boolean;
  inviting: boolean;
  savingProfile: boolean;
}

const initialState: WorkspacesState = {
  items: [],
  activeWorkspaceId: "",
  members: [],
  loading: false,
  loadingMembers: false,
  inviting: false,
  savingProfile: false,
};

export const fetchAllWorkspaces = createAsyncThunk<
  WorkspaceSummaryItem[],
  void,
  { rejectValue: string }
>("workspaces/fetchAll", async (_, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/workspaces");
    const json = (await res.json()) as {
      success?: boolean;
      data?: WorkspaceSummaryItem[];
      message?: string;
    };
    if (!json.success) {
      return rejectWithValue(json.message ?? "Failed to load workspaces.");
    }
    return json.data ?? [];
  } catch {
    return rejectWithValue("Failed to load workspaces.");
  }
});

export const fetchWorkspaceMembers = createAsyncThunk<
  WorkspaceMemberItem[],
  string,
  { rejectValue: string }
>("workspaces/fetchMembers", async (workspaceId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/workspaces/${workspaceId}/members`);
    const json = (await res.json()) as {
      success?: boolean;
      members?: WorkspaceMemberItem[];
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to load team members.");
    }
    return json.members ?? [];
  } catch {
    return rejectWithValue("Failed to load team members.");
  }
});

export const inviteWorkspaceMember = createAsyncThunk<
  WorkspaceMemberItem,
  { workspaceId: string; email: string; role: "admin" | "member" },
  { rejectValue: string }
>(
  "workspaces/inviteMember",
  async ({ workspaceId, email, role }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        member?: WorkspaceMemberItem;
        error?: string;
      };
      if (!res.ok || !json.success || !json.member) {
        return rejectWithValue(json.error ?? "Failed to add team member.");
      }
      return json.member;
    } catch {
      return rejectWithValue("Network error while adding member.");
    }
  },
);

export const updateWorkspaceMemberRole = createAsyncThunk<
  { memberId: string; role: "owner" | "admin" | "member" },
  { workspaceId: string; memberId: string; role: "owner" | "admin" | "member" },
  { rejectValue: string }
>(
  "workspaces/updateMemberRole",
  async ({ workspaceId, memberId, role }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, role }),
      });
      const json = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !json.success) {
        return rejectWithValue(json.error ?? "Failed to update role.");
      }
      return { memberId, role };
    } catch {
      return rejectWithValue("Failed to update role.");
    }
  },
);

export const removeWorkspaceMember = createAsyncThunk<
  string,
  { workspaceId: string; memberId: string },
  { rejectValue: string }
>(
  "workspaces/removeMember",
  async ({ workspaceId, memberId }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId }),
      });
      const json = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !json.success) {
        return rejectWithValue(json.error ?? "Failed to remove member.");
      }
      return memberId;
    } catch {
      return rejectWithValue("Failed to remove member.");
    }
  },
);

export const updateUserProfile = createAsyncThunk<
  void,
  { fullName?: string; currentPassword?: string; newPassword?: string },
  { rejectValue: string }
>("workspaces/updateProfile", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to update profile.");
    }
  } catch {
    return rejectWithValue("Network error while updating profile.");
  }
});

const workspacesSlice = createSlice({
  name: "workspaces",
  initialState,
  reducers: {
    setActiveWorkspaceId(state, action: { payload: string }) {
      state.activeWorkspaceId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllWorkspaces.pending, (state) => {
        if (state.items.length === 0) state.loading = true;
      })
      .addCase(fetchAllWorkspaces.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        if (
          action.payload.length > 0 &&
          (!state.activeWorkspaceId ||
            !action.payload.some((w) => w.id === state.activeWorkspaceId))
        ) {
          state.activeWorkspaceId = action.payload[0].id;
        }
      })
      .addCase(fetchAllWorkspaces.rejected, (state) => {
        state.loading = false;
      })
      .addCase(fetchWorkspaceMembers.pending, (state) => {
        state.loadingMembers = true;
      })
      .addCase(fetchWorkspaceMembers.fulfilled, (state, action) => {
        state.loadingMembers = false;
        state.members = action.payload;
      })
      .addCase(fetchWorkspaceMembers.rejected, (state) => {
        state.loadingMembers = false;
      })
      .addCase(inviteWorkspaceMember.pending, (state) => {
        state.inviting = true;
      })
      .addCase(inviteWorkspaceMember.fulfilled, (state, action) => {
        state.inviting = false;
        state.members.push(action.payload);
      })
      .addCase(inviteWorkspaceMember.rejected, (state) => {
        state.inviting = false;
      })
      .addCase(updateWorkspaceMemberRole.fulfilled, (state, action) => {
        state.members = state.members.map((m) =>
          m.id === action.payload.memberId
            ? { ...m, role: action.payload.role }
            : m,
        );
      })
      .addCase(removeWorkspaceMember.fulfilled, (state, action) => {
        state.members = state.members.filter((m) => m.id !== action.payload);
      })
      .addCase(updateUserProfile.pending, (state) => {
        state.savingProfile = true;
      })
      .addCase(updateUserProfile.fulfilled, (state) => {
        state.savingProfile = false;
      })
      .addCase(updateUserProfile.rejected, (state) => {
        state.savingProfile = false;
      });
  },
});

export const { setActiveWorkspaceId } = workspacesSlice.actions;
export default workspacesSlice.reducer;
