import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface AgentPersonaItem {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  allowedTools: string[];
  defaultModel: string | null;
  createdAt: string;
}

export interface PersonasState {
  items: AgentPersonaItem[];
  selectedPersonaId: string;
  loading: boolean;
  creating: boolean;
  hasLoaded: boolean;
}

const initialState: PersonasState = {
  items: [],
  selectedPersonaId: "",
  loading: false,
  creating: false,
  hasLoaded: false,
};

export const fetchPersonas = createAsyncThunk<
  AgentPersonaItem[],
  void,
  { rejectValue: string }
>("personas/fetchAll", async (_, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/agents/personas");
    const json = (await res.json()) as {
      success?: boolean;
      personas?: AgentPersonaItem[];
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to load personas.");
    }
    return json.personas ?? [];
  } catch {
    return rejectWithValue("Failed to load personas.");
  }
});

export const createPersona = createAsyncThunk<
  AgentPersonaItem,
  {
    name: string;
    description?: string;
    systemPrompt: string;
    defaultModel?: string;
  },
  { rejectValue: string }
>("personas/create", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/agents/personas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      success?: boolean;
      persona?: AgentPersonaItem;
      error?: string;
    };
    if (!res.ok || !json.success || !json.persona) {
      return rejectWithValue(json.error ?? "Failed to create persona.");
    }
    return json.persona;
  } catch {
    return rejectWithValue("Failed to create persona.");
  }
});

export const deletePersona = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("personas/delete", async (personaId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/agents/personas/${personaId}`, {
      method: "DELETE",
    });
    const json = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to delete persona.");
    }
    return personaId;
  } catch {
    return rejectWithValue("Failed to delete persona.");
  }
});

const personasSlice = createSlice({
  name: "personas",
  initialState,
  reducers: {
    setSelectedPersonaId(state, action: { payload: string }) {
      state.selectedPersonaId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPersonas.pending, (state) => {
        if (!state.hasLoaded) state.loading = true;
      })
      .addCase(fetchPersonas.fulfilled, (state, action) => {
        state.loading = false;
        state.hasLoaded = true;
        state.items = action.payload;
      })
      .addCase(fetchPersonas.rejected, (state) => {
        state.loading = false;
      })
      .addCase(createPersona.pending, (state) => {
        state.creating = true;
      })
      .addCase(createPersona.fulfilled, (state, action) => {
        state.creating = false;
        state.items.unshift(action.payload);
        state.selectedPersonaId = action.payload.id;
      })
      .addCase(createPersona.rejected, (state) => {
        state.creating = false;
      })
      .addCase(deletePersona.fulfilled, (state, action) => {
        state.items = state.items.filter((p) => p.id !== action.payload);
        if (state.selectedPersonaId === action.payload) {
          state.selectedPersonaId = "";
        }
      });
  },
});

export const { setSelectedPersonaId } = personasSlice.actions;
export default personasSlice.reducer;
