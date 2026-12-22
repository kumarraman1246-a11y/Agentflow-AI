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

export interface CustomerLinkedTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string | null;
  createdAt: string;
}

export interface CustomerDetail extends CustomerRow {
  updatedAt: string;
  tasks: CustomerLinkedTask[];
}

export interface CustomersState {
  items: CustomerRow[];
  selectedDetail: CustomerDetail | null;
  loading: boolean;
  refreshing: boolean;
  loadingDetail: boolean;
  updating: boolean;
  deleting: boolean;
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
  selectedDetail: null,
  loading: true,
  refreshing: false,
  loadingDetail: false,
  updating: false,
  deleting: false,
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

export const fetchCustomerDetail = createAsyncThunk<
  CustomerDetail,
  string,
  { rejectValue: string }
>("customers/fetchCustomerDetail", async (customerId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/customers/${customerId}`);
    const data = (await res.json()) as {
      success?: boolean;
      customer?: CustomerDetail;
      error?: string;
    };
    if (!res.ok || !data.success || !data.customer) {
      return rejectWithValue(data.error ?? "Failed to load customer details.");
    }
    return data.customer;
  } catch {
    return rejectWithValue("Failed to load customer details.");
  }
});

export const updateCustomer = createAsyncThunk<
  CustomerRow,
  {
    customerId: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    company?: string | null;
    notes?: string | null;
  },
  { rejectValue: string }
>(
  "customers/updateCustomer",
  async ({ customerId, ...patch }, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        success?: boolean;
        customer?: CustomerRow;
        error?: string;
      };
      if (!res.ok || !data.success || !data.customer) {
        return rejectWithValue(data.error ?? "Failed to update customer.");
      }
      return data.customer;
    } catch {
      return rejectWithValue("Failed to update customer.");
    }
  },
);

export const deleteCustomer = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("customers/deleteCustomer", async (customerId, { rejectWithValue }) => {
  try {
    const res = await fetch(`/api/customers/${customerId}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !data.success) {
      return rejectWithValue(data.error ?? "Failed to delete customer.");
    }
    return customerId;
  } catch {
    return rejectWithValue("Failed to delete customer.");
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
    clearCustomerDetail(state) {
      state.selectedDetail = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomers.pending, (state) => {
        if (state.items.length === 0) {
          state.loading = true;
        }
        state.refreshing = true;
        state.error = null;
      })
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.items = action.payload.customers;
        if (action.payload.pagination) {
          state.total = action.payload.pagination.total;
          state.totalPages = action.payload.pagination.totalPages;
        }
      })
      .addCase(fetchCustomers.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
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
      })
      .addCase(fetchCustomerDetail.pending, (state) => {
        state.loadingDetail = true;
      })
      .addCase(fetchCustomerDetail.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.selectedDetail = action.payload;
      })
      .addCase(fetchCustomerDetail.rejected, (state) => {
        state.loadingDetail = false;
      })
      .addCase(updateCustomer.pending, (state) => {
        state.updating = true;
      })
      .addCase(updateCustomer.fulfilled, (state, action) => {
        state.updating = false;
        state.items = state.items.map((c) =>
          c.id === action.payload.id ? action.payload : c,
        );
        if (state.selectedDetail?.id === action.payload.id) {
          state.selectedDetail = {
            ...state.selectedDetail,
            ...action.payload,
          };
        }
      })
      .addCase(updateCustomer.rejected, (state) => {
        state.updating = false;
      })
      .addCase(deleteCustomer.pending, (state) => {
        state.deleting = true;
      })
      .addCase(deleteCustomer.fulfilled, (state, action) => {
        state.deleting = false;
        state.items = state.items.filter((c) => c.id !== action.payload);
        state.total = Math.max(0, state.total - 1);
        if (state.selectedDetail?.id === action.payload) {
          state.selectedDetail = null;
        }
      })
      .addCase(deleteCustomer.rejected, (state) => {
        state.deleting = false;
      });
  },
});

export const { setCustomersPage, setCustomersLimit, clearCustomerDetail } =
  customersSlice.actions;
export default customersSlice.reducer;
