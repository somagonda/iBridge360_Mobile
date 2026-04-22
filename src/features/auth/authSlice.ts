import axios from 'axios';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authHttp, ilearnHttp } from '../../services/http/clients';
import { env } from '../../config/env';
import { secureStorage } from '../../services/security/secureStorage';
import { StorageKeys } from '../../services/security/storageKeys';
import { parseAxiosError } from '../../utils/error/parseAxiosError';
import { ErrorCodes } from '../../utils/error/errorCodes';

type AuthState = {
  token: string | null;
  iLearnToken: string | null;
  iCapabilityToken: string | null;
  loginSource: 'IBRIDGE' | 'ICAPABILITY' | null;
  isAuthenticated: boolean;
  /** True while bootstrapAuth is running (reading persisted tokens on startup).
   *  Show a splash screen instead of auth/app screens during this window. */
  isBootstrapping: boolean;
  loading: boolean;
  error: string | null;
  info: string | null;
  user: { _id?: string; firstName?: string; lastName?: string; email?: string } | null;
  // iLearn profile can be flat { _id, email } or nested { user: { _id, email }, ... }
  ilearnUser: { _id?: string; email?: string; user?: { _id?: string; email?: string } } | null;
  capabilityUser: { userid?: string; username?: string; role?: string } | null;
};

const initialState: AuthState = {
  token: null,
  iLearnToken: null,
  iCapabilityToken: null,
  loginSource: null,
  isAuthenticated: false,
  isBootstrapping: true, // start true — splash until bootstrap settles
  loading: false,
  error: null,
  info: null,
  user: null,
  ilearnUser: null,
  capabilityUser: null,
};

function parseStoredJson<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export const bootstrapAuth = createAsyncThunk('auth/bootstrap', async () => {
  const token = await secureStorage.get(StorageKeys.IBRIDGE_TOKEN);
  const iLearnToken = await secureStorage.get(StorageKeys.ILEARN_TOKEN);
  const iCapabilityToken = await secureStorage.get(StorageKeys.ICAPABILITY_TOKEN);
  const source = await secureStorage.get(StorageKeys.LOGIN_SOURCE);
  const userRaw = await secureStorage.get(StorageKeys.IBRIDGE_USER_JSON);
  const iLearnRaw = await secureStorage.get(StorageKeys.ILEARN_PROFILE);
  const capRaw = await secureStorage.get(StorageKeys.ICAPABILITY_USER_JSON);
  console.warn('[Bootstrap] iLearnRaw stored:', iLearnRaw?.slice(0, 200));
  return {
    token,
    iLearnToken,
    iCapabilityToken,
    loginSource: source as AuthState['loginSource'],
    user: parseStoredJson<AuthState['user']>(userRaw),
    ilearnUser: parseStoredJson<AuthState['ilearnUser']>(iLearnRaw),
    capabilityUser: parseStoredJson<AuthState['capabilityUser']>(capRaw),
  };
});

export const fetchCurrentUser = createAsyncThunk(
  'auth/fetchCurrentUser',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const res = await authHttp.get('/api/user/profile');

      // Backend returns { isAuthenticated: false } when account is disabled
      if (res?.data?.isAuthenticated === false) {
        await secureStorage.clear().catch(() => {});
        dispatch(logoutLocal());
        return rejectWithValue('Your account has been suspended. Please contact support.');
      }

      const user = (res?.data?.user ?? res?.data ?? null) as AuthState['user'];
      if (user) {
        await secureStorage.set(StorageKeys.IBRIDGE_USER_JSON, JSON.stringify(user));
      }
      return user;
    } catch (e) {
      const parsed = parseAxiosError(e);
      // 400 from /profile means account is suspended/disabled
      if (
        parsed.code === ErrorCodes.BAD_REQUEST ||
        parsed.message?.toLowerCase().includes('suspended')
      ) {
        await secureStorage.clear().catch(() => {});
        dispatch(logoutLocal());
      }
      return rejectWithValue(parsed.message);
    }
  },
);

export const loginUser = createAsyncThunk(
  'auth/login',
  async (
    payload: { email: string; password: string },
    { dispatch, rejectWithValue },
  ) => {
    try {
      await secureStorage.clear();
      const identity = payload.email.trim();

      // Send email only when it looks like an email; otherwise send userName only.
      const requestPayload: { email?: string; password: string; userName?: string } = {
        password: payload.password,
      };
      if (identity.includes('@')) {
        requestPayload.email = identity;
      } else {
        requestPayload.userName = identity;
      }

      console.warn('[Login] sending payload keys:', Object.keys(requestPayload).join(','));

      const res = await authHttp.post('/api/user/unifiedLogin', requestPayload);
      const token = res?.data?.token as string;
      const app = (res?.data?.app ?? 'IBRIDGE') as AuthState['loginSource'];
      console.warn('[Login] response app:' + app + ' token:' + !!token);
      if (!token) {
        return rejectWithValue('Invalid login response from server.');
      }

      if (app === 'IBRIDGE') {
        await secureStorage.set(StorageKeys.IBRIDGE_TOKEN, token);
        await secureStorage.set(StorageKeys.LOGIN_SOURCE, 'IBRIDGE');

        const userResult = await dispatch(fetchCurrentUser()).unwrap();
        console.warn('[Login] iBridge user:' + userResult?._id);

        // iLearn token exchange — non-critical, wrapped so login still succeeds if it fails.
        // IMPORTANT: Use plain axios (no interceptors) so any stale/invalid iLearn token
        // previously stored does NOT get sent as a header on this exchange request.
        let iLearnToken: string | null = null;
        let iLearnProfile: AuthState['ilearnUser'] = null;
        try {
          console.warn('[Login] iLearn exchange → GET /ibridge/user/<ibridgeToken>');
          const ilearnExchange = await axios.get(
            `${env.ilearnBaseUrl}/ibridge/user/${token}`,
            { timeout: 15000, headers: { Accept: 'application/json' } },
          );
          console.warn('[Login] iLearn exchange raw:', JSON.stringify(ilearnExchange?.data)?.slice(0, 200));

          // Extract token — can be at data.token, data itself (string), or data.data.token
          let rawToken: string | null = null;
          const d = ilearnExchange?.data;
          if (typeof d === 'string' && d.length > 10) {
            rawToken = d;
          } else if (d && typeof d === 'object') {
            rawToken = (d.token ?? d.data?.token ?? null) as string | null;
          }

          // Strip any "Bearer " prefix the server may include (web does this too)
          if (rawToken && typeof rawToken === 'string') {
            iLearnToken = rawToken.replace(/^Bearer\s+/i, '').trim();
          }

          if (iLearnToken && iLearnToken.length > 10) {
            console.warn('[Login] iLearn token obtained, length:', iLearnToken.length);
            await secureStorage.set(StorageKeys.ILEARN_TOKEN, iLearnToken);

            // Now fetch profile using ilearnHttp — the new clean token is already stored
            const iLearnProfileRes = await ilearnHttp.get('/user/profile');
            iLearnProfile = (iLearnProfileRes?.data ?? null) as AuthState['ilearnUser'];
            console.warn('[Login] iLearn profile raw:', JSON.stringify(iLearnProfile)?.slice(0, 200));
            if (iLearnProfile) {
              await secureStorage.set(StorageKeys.ILEARN_PROFILE, JSON.stringify(iLearnProfile));
            }
          } else {
            console.warn('[Login] iLearn exchange returned no usable token. Raw:', JSON.stringify(d)?.slice(0, 100));
          }
        } catch (ilearnErr) {
          console.warn('[Login] iLearn exchange failed:', String(ilearnErr));
        }

        // Capability token exchange — non-critical.
        // Use plain axios (no capabilityHttp) so a stale ICAPABILITY_TOKEN is never sent as Bearer to /ibridge.
        let capToken: string | null = null;
        let capUser: AuthState['capabilityUser'] = null;
        try {
          const capBase = env.capabilityBaseUrl.replace(/\/?$/, '/');
          const capUrl = `${capBase}ibridge?skill=${encodeURIComponent(token)}`;
          const capExchange = await axios.get(capUrl, { timeout: 15000, headers: { Accept: 'application/json' } });
          const d = capExchange?.data;
          if (typeof d === 'string' && d.length > 10) {
            capToken = d.replace(/^Bearer\s+/i, '').trim();
          } else if (d && typeof d === 'object') {
            const raw = (d as { token?: string }).token;
            capToken = typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : null;
            capUser = d as AuthState['capabilityUser'];
          }
          if (capToken) await secureStorage.set(StorageKeys.ICAPABILITY_TOKEN, capToken);
          if (capUser) {
            await secureStorage.set(StorageKeys.ICAPABILITY_USER_JSON, JSON.stringify(capUser));
          }
        } catch (capErr) {
          console.warn('[Login] Capability exchange failed:' + String(capErr));
        }

        console.warn('[Login] complete capToken:' + !!capToken);
        return {
          token,
          iLearnToken,
          iCapabilityToken: capToken,
          loginSource: app,
          user: userResult,
          ilearnUser: iLearnProfile,
          capabilityUser: capUser,
        };
      }

      await secureStorage.set(StorageKeys.ICAPABILITY_TOKEN, token);
      await secureStorage.set(StorageKeys.LOGIN_SOURCE, 'ICAPABILITY');
      await secureStorage.set(
        StorageKeys.ICAPABILITY_USER_JSON,
        JSON.stringify(res.data),
      );
      return {
        token: null,
        iLearnToken: null,
        iCapabilityToken: token,
        loginSource: app,
        user: null,
        ilearnUser: null,
        capabilityUser: res.data as AuthState['capabilityUser'],
      };
    } catch (e) {
      const parsed = parseAxiosError(e);
      if (parsed.code === ErrorCodes.UNAUTHORIZED) {
        return rejectWithValue('Invalid username/email or password.');
      }
      return rejectWithValue(parsed.message);
    }
  },
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (
    payload: {
      firstName: string;
      lastName: string;
      userName: string;
      email: string;
      phoneNumber: string;
      password: string;
      education: string;
      city: string;
    },
    { rejectWithValue },
  ) => {
    try {
      await authHttp.post('/api/user/signUp', payload);
      return true;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const forgotPassword = createAsyncThunk(
  'auth/forgotPassword',
  async (email: string, { rejectWithValue }) => {
    try {
      await authHttp.put('/api/user/passwordlink', { email });
      return true;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const resetPassword = createAsyncThunk(
  'auth/resetPassword',
  async (
    payload: { token: string; password: string; confirmPassword: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await authHttp.put('/api/user/reset', payload);
      return (res?.data?.message as string) || 'Password reset successfully.';
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const profileResetPassword = createAsyncThunk(
  'auth/profileResetPassword',
  async (
    payload: { password: string; confirmPassword: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await authHttp.put('/api/user/profilePasswordReset', payload);
      return (res?.data?.message as string) || 'Password updated successfully.';
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearInfo(state) {
      state.info = null;
    },
    logoutLocal(state) {
      state.token = null;
      state.iLearnToken = null;
      state.iCapabilityToken = null;
      state.loginSource = null;
      state.isAuthenticated = false;
      state.user = null;
      state.ilearnUser = null;
      state.capabilityUser = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.iLearnToken = action.payload.iLearnToken;
        state.iCapabilityToken = action.payload.iCapabilityToken;
        state.loginSource = action.payload.loginSource;
        state.user = action.payload.user;
        state.ilearnUser = action.payload.ilearnUser;
        state.capabilityUser = action.payload.capabilityUser;
        state.isAuthenticated = !!(action.payload.token || action.payload.iCapabilityToken);
        state.isBootstrapping = false; // done — show the real screen
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.isBootstrapping = false; // failed — still show login
      })
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.info = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.token;
        state.iLearnToken = action.payload.iLearnToken;
        state.iCapabilityToken = action.payload.iCapabilityToken;
        state.loginSource = action.payload.loginSource;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.ilearnUser = action.payload.ilearnUser;
        state.capabilityUser = action.payload.capabilityUser;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Login failed';
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.info = null;
      })
      .addCase(registerUser.fulfilled, (state) => {
        state.loading = false;
        state.info = 'Registration successful. Please sign in.';
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Registration failed';
      })
      .addCase(forgotPassword.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.info = null;
      })
      .addCase(forgotPassword.fulfilled, (state) => {
        state.loading = false;
        state.info = 'Reset link sent to your email.';
      })
      .addCase(forgotPassword.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Request failed';
      })
      .addCase(resetPassword.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.info = null;
      })
      .addCase(resetPassword.fulfilled, (state, action) => {
        state.loading = false;
        state.info = action.payload;
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Password reset failed';
      })
      .addCase(profileResetPassword.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.info = null;
      })
      .addCase(profileResetPassword.fulfilled, (state, action) => {
        state.loading = false;
        state.info = action.payload;
      })
      .addCase(profileResetPassword.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Password update failed';
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  },
});

export const { clearError, clearInfo, logoutLocal } = authSlice.actions;

/** Full sign-out: clears secure storage THEN wipes Redux state. */
export const logoutUser = createAsyncThunk('auth/logoutUser', async (_, { dispatch }) => {
  await secureStorage.clear().catch(() => {});
  dispatch(logoutLocal());
});

export default authSlice.reducer;
