import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface WorkspaceItem {
  id: string;
  name: string;
  description: string | null;
}

export interface DocumentItem {
  id: string;
  name: string;
  mimeType: string;
  fileSize: number;
  status: string;
  chunkCount?: number;
  pageCount?: number | null;
  createdAt: string;
}

export interface SearchMatch {
  documentId: string;
  documentName?: string;
  content: string;
  similarity: number;
}

export interface KnowledgeBaseState {
  workspaces: WorkspaceItem[];
  selectedWorkspaceId: string;
  loadedWorkspaceId: string | null;
  documents: DocumentItem[];
  loadingWorkspaces: boolean;
  loadingDocs: boolean;
  refreshingDocs: boolean;
  uploading: boolean;
  creatingWorkspace: boolean;
  deleting: boolean;
  ingestingUrl: boolean;
  searching: boolean;
  hasSearched: boolean;
  ragAnswer: string | null;
  matches: SearchMatch[];
}

const initialState: KnowledgeBaseState = {
  workspaces: [],
  selectedWorkspaceId: "",
  loadedWorkspaceId: null,
  documents: [],
  loadingWorkspaces: true,
  loadingDocs: false,
  refreshingDocs: false,
  uploading: false,
  creatingWorkspace: false,
  deleting: false,
  ingestingUrl: false,
  searching: false,
  hasSearched: false,
  ragAnswer: null,
  matches: [],
};

export const fetchWorkspaces = createAsyncThunk<
  WorkspaceItem[],
  void,
  { rejectValue: string }
>("knowledgeBase/fetchWorkspaces", async (_, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/workspaces");
    const json = (await res.json()) as {
      success?: boolean;
      data?: WorkspaceItem[];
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

export const createWorkspace = createAsyncThunk<
  WorkspaceItem,
  { name: string; description?: string },
  { rejectValue: string }
>("knowledgeBase/createWorkspace", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      success?: boolean;
      data?: WorkspaceItem;
      message?: string;
    };
    if (!res.ok || !json.success || !json.data) {
      return rejectWithValue(json.message ?? "Failed to create workspace.");
    }
    return json.data;
  } catch {
    return rejectWithValue("Network error while creating workspace.");
  }
});

export const fetchDocuments = createAsyncThunk<
  DocumentItem[],
  string,
  { rejectValue: string }
>("knowledgeBase/fetchDocuments", async (workspaceId, { rejectWithValue }) => {
  if (!workspaceId) return [];
  try {
    const res = await fetch(
      `/api/knowledge-base/documents?workspaceId=${encodeURIComponent(workspaceId)}`,
    );
    const json = (await res.json()) as {
      success?: boolean;
      documents?: DocumentItem[];
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to load documents.");
    }
    return json.documents ?? [];
  } catch {
    return rejectWithValue("Failed to load documents.");
  }
});

export const uploadDocument = createAsyncThunk<
  void,
  { workspaceId: string; file: File },
  { rejectValue: string }
>("knowledgeBase/uploadDocument", async ({ workspaceId, file }, { rejectWithValue }) => {
  try {
    const formData = new FormData();
    formData.append("workspaceId", workspaceId);
    formData.append("file", file);
    const res = await fetch("/api/knowledge-base/documents", {
      method: "POST",
      body: formData,
    });
    const json = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to upload document.");
    }
  } catch {
    return rejectWithValue("Network error while uploading document.");
  }
});

export const ingestUrl = createAsyncThunk<
  DocumentItem | undefined,
  { workspaceId: string; url: string },
  { rejectValue: string }
>("knowledgeBase/ingestUrl", async ({ workspaceId, url }, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/knowledge-base/ingest-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, url }),
    });
    const json = (await res.json()) as {
      success?: boolean;
      document?: DocumentItem;
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to ingest URL.");
    }
    return json.document;
  } catch {
    return rejectWithValue("Network error while ingesting URL.");
  }
});

export const deleteDocument = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("knowledgeBase/deleteDocument", async (documentId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/knowledge-base/documents/${documentId}`, {
      method: "DELETE",
    });
    const json = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Failed to delete document.");
    }
    return documentId;
  } catch {
    return rejectWithValue("Network error while deleting document.");
  }
});

export const searchKnowledgeBase = createAsyncThunk<
  { answer: string | null; matches: SearchMatch[] },
  { workspaceId: string; query: string; mode: "rag" | "search" },
  { rejectValue: string }
>("knowledgeBase/search", async ({ workspaceId, query, mode }, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/knowledge-base/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId,
        query,
        mode,
        limit: 5,
        similarityThreshold: 0.2,
      }),
    });
    const json = (await res.json()) as {
      success?: boolean;
      answer?: string;
      matches?: SearchMatch[];
      references?: SearchMatch[];
      error?: string;
    };
    if (!res.ok || !json.success) {
      return rejectWithValue(json.error ?? "Search failed.");
    }
    return {
      answer: json.answer ?? null,
      matches: json.matches ?? json.references ?? [],
    };
  } catch {
    return rejectWithValue("Network error while searching knowledge base.");
  }
});

const knowledgeBaseSlice = createSlice({
  name: "knowledgeBase",
  initialState,
  reducers: {
    setSelectedWorkspaceId(state, action: { payload: string }) {
      const changed = state.selectedWorkspaceId !== action.payload;
      state.selectedWorkspaceId = action.payload;
      if (changed) {
        state.loadingDocs = true;
      }
      state.ragAnswer = null;
      state.matches = [];
      state.hasSearched = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.pending, (state) => {
        if (state.workspaces.length === 0) {
          state.loadingWorkspaces = true;
        }
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.loadingWorkspaces = false;
        state.workspaces = action.payload;
        if (
          action.payload.length > 0 &&
          (!state.selectedWorkspaceId ||
            !action.payload.some((w) => w.id === state.selectedWorkspaceId))
        ) {
          state.selectedWorkspaceId = action.payload[0].id;
        }
      })
      .addCase(fetchWorkspaces.rejected, (state) => {
        state.loadingWorkspaces = false;
      })
      .addCase(createWorkspace.pending, (state) => {
        state.creatingWorkspace = true;
      })
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.creatingWorkspace = false;
        state.workspaces.unshift(action.payload);
        state.selectedWorkspaceId = action.payload.id;
      })
      .addCase(createWorkspace.rejected, (state) => {
        state.creatingWorkspace = false;
      })
      .addCase(fetchDocuments.pending, (state, action) => {
        if (state.loadedWorkspaceId !== action.meta.arg) {
          state.loadingDocs = true;
        }
        state.refreshingDocs = true;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.loadingDocs = false;
        state.refreshingDocs = false;
        state.loadedWorkspaceId = action.meta.arg;
        state.documents = action.payload;
      })
      .addCase(fetchDocuments.rejected, (state) => {
        state.loadingDocs = false;
        state.refreshingDocs = false;
      })
      .addCase(uploadDocument.pending, (state) => {
        state.uploading = true;
      })
      .addCase(uploadDocument.fulfilled, (state) => {
        state.uploading = false;
      })
      .addCase(uploadDocument.rejected, (state) => {
        state.uploading = false;
      })
      .addCase(ingestUrl.pending, (state) => {
        state.ingestingUrl = true;
      })
      .addCase(ingestUrl.fulfilled, (state) => {
        state.ingestingUrl = false;
      })
      .addCase(ingestUrl.rejected, (state) => {
        state.ingestingUrl = false;
      })
      .addCase(deleteDocument.pending, (state) => {
        state.deleting = true;
      })
      .addCase(deleteDocument.fulfilled, (state, action) => {
        state.deleting = false;
        state.documents = state.documents.filter((d) => d.id !== action.payload);
      })
      .addCase(deleteDocument.rejected, (state) => {
        state.deleting = false;
      })
      .addCase(searchKnowledgeBase.pending, (state) => {
        state.searching = true;
        state.hasSearched = false;
        state.ragAnswer = null;
        state.matches = [];
      })
      .addCase(searchKnowledgeBase.fulfilled, (state, action) => {
        state.searching = false;
        state.hasSearched = true;
        state.ragAnswer = action.payload.answer;
        state.matches = action.payload.matches;
      })
      .addCase(searchKnowledgeBase.rejected, (state) => {
        state.searching = false;
      });
  },
});

export const { setSelectedWorkspaceId } = knowledgeBaseSlice.actions;
export default knowledgeBaseSlice.reducer;
