import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

interface AuthFieldErrors {
  full_name?: string[];
  email?: string[];
  password?: string[];
}

export interface AuthState {
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  loading: false,
  error: null,
};

export const loginUser = createAsyncThunk<
  void,
  { email: string; password: string },
  { rejectValue: string }
>("auth/loginUser", async (payload, { rejectWithValue }) => {
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        email: payload.email.trim(),
        password: payload.password,
      }),
    });

    const result = (await response.json()) as {
      success?: boolean;
      message?: string;
      errors?: AuthFieldErrors;
    };

    if (!response.ok || !result.success) {
      const validationError =
        result.errors?.email?.[0] || result.errors?.password?.[0];
      return rejectWithValue(
        validationError || result.message || "Login failed. Please try again.",
      );
    }
  } catch {
    return rejectWithValue("Unable to connect to the server. Please try again.");
  }
});

export const registerUser = createAsyncThunk<
  void,
  { full_name: string; email: string; password: string },
  { rejectValue: string }
>("auth/registerUser", async (payload, { rejectWithValue }) => {
  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        full_name: payload.full_name.trim(),
        email: payload.email.trim(),
        password: payload.password,
      }),
    });

    const result = (await response.json()) as {
      success?: boolean;
      message?: string;
      errors?: AuthFieldErrors;
    };

    if (!response.ok || !result.success) {
      const validationError =
        result.errors?.full_name?.[0] ||
        result.errors?.email?.[0] ||
        result.errors?.password?.[0];
      return rejectWithValue(
        validationError || result.message || "Unable to create your account.",
      );
    }
  } catch {
    return rejectWithValue("Unable to connect to the server. Please try again.");
  }
});

export const logoutUser = createAsyncThunk<void, void, { rejectValue: string }>(
  "auth/logoutUser",
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        return rejectWithValue(result.message || "Logout failed.");
      }
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Login failed. Please try again.";
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Unable to create your account.";
      })
      .addCase(logoutUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Logout failed.";
      });
  },
});

export const { clearAuthError } = authSlice.actions;
export default authSlice.reducer;
