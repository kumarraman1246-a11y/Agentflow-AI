import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";

export interface ModelOption {
  id: string;
  label: string;
  provider: "gemini" | "groq";
  supportsAgentTools: boolean;
  available: boolean;
}

export const DEFAULT_MODEL_OPTION: ModelOption = {
  id: "gemini-3.5-flash-lite",
  label: "Gemini 3.5 Flash Lite (Agents + Tools)",
  provider: "gemini",
  supportsAgentTools: true,
  available: true,
};

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ConversationItem {
  id: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationsState {
  items: ConversationItem[];
  messages: ChatMessageItem[];
  activeConversationId: string | null;
  modelOptions: ModelOption[];
  selectedModelId: string;
  isHistoryLoading: boolean;
  isRenaming: boolean;
  isDeleting: boolean;
  historyError: string | null;
}

const initialState: ConversationsState = {
  items: [],
  messages: [],
  activeConversationId: null,
  modelOptions: [DEFAULT_MODEL_OPTION],
  selectedModelId: DEFAULT_MODEL_OPTION.id,
  isHistoryLoading: false,
  isRenaming: false,
  isDeleting: false,
  historyError: null,
};

export const fetchAiModels = createAsyncThunk<ModelOption[], void>(
  "conversations/fetchAiModels",
  async () => {
    const res = await fetch("/api/ai/models");
    const data = (await res.json()) as {
      success?: boolean;
      models?: ModelOption[];
    };
    if (data.success && Array.isArray(data.models) && data.models.length > 0) {
      return data.models;
    }
    return [DEFAULT_MODEL_OPTION];
  },
);

export const fetchConversations = createAsyncThunk<
  ConversationItem[],
  void,
  { rejectValue: string }
>("conversations/fetchConversations", async (_, { rejectWithValue }) => {
  try {
    const response = await axios.get("/api/conversations");
    if (response.data.success) {
      return response.data.data as ConversationItem[];
    }
    return rejectWithValue("Unable to load conversation history.");
  } catch (err) {
    return rejectWithValue(
      axios.isAxiosError(err)
        ? err.response?.data?.error || "Unable to load conversation history."
        : "Something went wrong while loading history.",
    );
  }
});

export const openConversationById = createAsyncThunk<
  { id: string; messages: ChatMessageItem[] },
  string,
  { rejectValue: string }
>("conversations/openConversationById", async (id, { rejectWithValue }) => {
  try {
    const response = await axios.get(`/api/conversations/${id}`);
    if (!response.data.success) {
      return rejectWithValue("Unable to open conversation.");
    }
    const conversation = response.data.data as {
      messages: Array<{ id: string; role: string; content: string }>;
    };
    const messages = conversation.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
      }));
    return { id, messages };
  } catch (err) {
    return rejectWithValue(
      axios.isAxiosError(err)
        ? err.response?.data?.error || "Unable to open conversation."
        : err instanceof Error
          ? err.message
          : "Something went wrong.",
    );
  }
});

export const createConversation = createAsyncThunk<
  string,
  { title: string },
  { rejectValue: string }
>("conversations/createConversation", async ({ title }, { rejectWithValue }) => {
  try {
    const convRes = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const convData = (await convRes.json()) as {
      data?: { id: string };
      conversation?: { id: string };
      error?: string;
    };
    const createdId = convData.data?.id ?? convData.conversation?.id;
    if (!convRes.ok || !createdId) {
      return rejectWithValue(
        convData.error ?? "Failed to create conversation.",
      );
    }
    return createdId;
  } catch {
    return rejectWithValue("Failed to create conversation.");
  }
});

export const renameConversation = createAsyncThunk<
  { id: string; title: string },
  { id: string; title: string },
  { rejectValue: string }
>(
  "conversations/renameConversation",
  async ({ id, title }, { rejectWithValue }) => {
    try {
      await axios.patch(`/api/conversations/${id}`, { title });
      return { id, title };
    } catch (err) {
      return rejectWithValue(
        axios.isAxiosError(err)
          ? err.response?.data?.error || "Unable to rename conversation."
          : "Something went wrong while renaming.",
      );
    }
  },
);

export const deleteConversationById = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("conversations/deleteConversationById", async (id, { rejectWithValue }) => {
  try {
    await axios.delete(`/api/conversations/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(
      axios.isAxiosError(err)
        ? err.response?.data?.error || "Unable to delete conversation."
        : "Something went wrong while deleting.",
    );
  }
});

const conversationsSlice = createSlice({
  name: "conversations",
  initialState,
  reducers: {
    setSelectedModelId(state, action: { payload: string }) {
      state.selectedModelId = action.payload;
    },
    setActiveConversationId(state, action: { payload: string | null }) {
      state.activeConversationId = action.payload;
    },
    setChatMessages(
      state,
      action: {
        payload:
          | ChatMessageItem[]
          | ((prev: ChatMessageItem[]) => ChatMessageItem[]),
      },
    ) {
      state.messages =
        typeof action.payload === "function"
          ? action.payload(state.messages)
          : action.payload;
    },
    setHistoryError(state, action: { payload: string | null }) {
      state.historyError = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAiModels.fulfilled, (state, action) => {
        state.modelOptions = action.payload;
      })
      .addCase(fetchConversations.pending, (state) => {
        if (state.items.length === 0) {
          state.isHistoryLoading = true;
        }
        state.historyError = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.isHistoryLoading = false;
        state.items = action.payload;
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.isHistoryLoading = false;
        state.historyError =
          action.payload ?? "Something went wrong while loading history.";
      })
      .addCase(openConversationById.pending, (state) => {
        state.historyError = null;
      })
      .addCase(openConversationById.fulfilled, (state, action) => {
        state.activeConversationId = action.payload.id;
        state.messages = action.payload.messages;
      })
      .addCase(openConversationById.rejected, (state, action) => {
        state.historyError = action.payload ?? "Unable to open conversation.";
      })
      .addCase(renameConversation.pending, (state) => {
        state.isRenaming = true;
        state.historyError = null;
      })
      .addCase(renameConversation.fulfilled, (state, action) => {
        state.isRenaming = false;
        state.items = state.items.map((c) =>
          c.id === action.payload.id ? { ...c, title: action.payload.title } : c,
        );
      })
      .addCase(renameConversation.rejected, (state, action) => {
        state.isRenaming = false;
        state.historyError =
          action.payload ?? "Something went wrong while renaming.";
      })
      .addCase(deleteConversationById.pending, (state) => {
        state.isDeleting = true;
        state.historyError = null;
      })
      .addCase(deleteConversationById.fulfilled, (state, action) => {
        state.isDeleting = false;
        state.items = state.items.filter((c) => c.id !== action.payload);
        if (state.activeConversationId === action.payload) {
          state.activeConversationId = null;
          state.messages = [];
        }
      })
      .addCase(deleteConversationById.rejected, (state, action) => {
        state.isDeleting = false;
        state.historyError =
          action.payload ?? "Something went wrong while deleting.";
      });
  },
});

export const {
  setSelectedModelId,
  setActiveConversationId,
  setChatMessages,
  setHistoryError,
} = conversationsSlice.actions;
export default conversationsSlice.reducer;
