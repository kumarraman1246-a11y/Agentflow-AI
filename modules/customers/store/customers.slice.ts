import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export interface CustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  notes: string | null;
  createdAt: string;
}

export interface CustomersState {
  items: CustomerRow[];
  loading: boolean;
  submitting: boolean;
  importing: boolean;
  exporting: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  error: string | null;
}

const initialState: CustomersState = {
  items: [],
  loading: true,
  submitting: false,
  importing: false,
  exporting: false,
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  error: null,
};

export const fetchCustomers = createAsyncThunk<
  {
    customers: CustomerRow[];
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  },
  { page: number; limit: number; search?: string },
  { rejectValue: string }
>("customers/fetchCustomers", async ({ page, limit, search }, { rejectWithValue }) => {
  try {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      ...(search ? { search } : {}),
    });
    const res = await fetch(`/api/customers?${params.toString()}`);
    const data = (await res.json()) as {
      success?: boolean;
      customers?: CustomerRow[];
      pagination?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
      error?: string;
    };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to load customers.");
    }
    return {
      customers: data.customers ?? [],
      pagination: data.pagination,
    };
  } catch {
    return rejectWithValue("Failed to load customers.");
  }
});

export const createCustomer = createAsyncThunk<
  CustomerRow,
  {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
    notes?: string;
  },
  { rejectValue: string }
>("customers/createCustomer", async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      success?: boolean;
      customer?: CustomerRow;
      error?: string;
    };
    if (!res.ok || !data.success || !data.customer) {
      return rejectWithValue(data.error ?? "Failed to create customer.");
    }
    return data.customer;
  } catch {
    return rejectWithValue("Network error while creating customer.");
  }
});

export const exportCustomers = createAsyncThunk<
  CustomerRow[],
  void,
  { rejectValue: string }
>("customers/exportCustomers", async (_, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/customers?page=1&limit=500");
    const data = (await res.json()) as {
      success?: boolean;
      customers?: CustomerRow[];
      error?: string;
    };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to export customers.");
    }
    return data.customers ?? [];
  } catch {
    return rejectWithValue("Failed to export customers.");
  }
});

export const importCustomers = createAsyncThunk<
  number,
  { csv: string },
  { rejectValue: string }
>("customers/importCustomers", async ({ csv }, { rejectWithValue }) => {
  try {
    const res = await fetch("/api/customers/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv }),
    });
    const data = (await res.json()) as {
      success?: boolean;
      importedCount?: number;
      error?: string;
    };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to import CSV.");
    }
    return data.importedCount ?? 0;
  } catch {
    return rejectWithValue("Failed to read or import CSV file.");
  }
});

const customersSlice = createSlice({
  name: "customers",
  initialState,
  reducers: {
    setCustomersPage(state, action: { payload: number }) {
      state.page = action.payload;
    },
    setCustomersLimit(state, action: { payload: number }) {
      state.limit = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.customers;
        if (action.payload.pagination) {
          state.total = action.payload.pagination.total;
          state.totalPages = action.payload.pagination.totalPages;
        }
      })
      .addCase(fetchCustomers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Failed to load customers.";
      })
      .addCase(createCustomer.pending, (state) => {
        state.submitting = true;
      })
      .addCase(createCustomer.fulfilled, (state) => {
        state.submitting = false;
      })
      .addCase(createCustomer.rejected, (state) => {
        state.submitting = false;
      })
      .addCase(exportCustomers.pending, (state) => {
        state.exporting = true;
      })
      .addCase(exportCustomers.fulfilled, (state) => {
        state.exporting = false;
      })
      .addCase(exportCustomers.rejected, (state) => {
        state.exporting = false;
      })
      .addCase(importCustomers.pending, (state) => {
        state.importing = true;
      })
      .addCase(importCustomers.fulfilled, (state) => {
        state.importing = false;
      })
      .addCase(importCustomers.rejected, (state) => {
        state.importing = false;
      });
  },
});

export const { setCustomersPage, setCustomersLimit } = customersSlice.actions;
export default customersSlice.reducer;
