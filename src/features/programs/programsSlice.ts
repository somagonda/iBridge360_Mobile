import axios from 'axios';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authHttp } from '../../services/http/clients';
import { env } from '../../config/env';
import { parseAxiosError } from '../../utils/error/parseAxiosError';

export type Program = {
  id: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
  meta?: string;
  price?: number;
  name?: string;
};

export type InsightsReport = {
  ilearnData?: {
    courseLengthDetails?: { duration?: number; userCourseProgress?: number };
    courseData?: Array<{
      title: string;
      percentage: number;
      timeLeft: number;
      totalVideoDuration: number;
      watchedDuration: number;
      lastActivity: string;
    }>;
  };
  iBridgeData?: { completedTasks?: number; scheduleCount?: number };
  capabilityData?: { capabilityTestsTaken?: number };
};

function toProgramList(input: unknown, fallbackPrefix: string): Program[] {
  const raw = Array.isArray(input)
    ? input
    : Array.isArray((input as { data?: unknown })?.data)
      ? ((input as { data: unknown[] }).data ?? [])
      : [];

  return raw.map((item, index) => {
    const source = item as Record<string, unknown>;
    const row = ((source.program as Record<string, unknown> | undefined) ?? source) as Record<
      string,
      unknown
    >;
    const id = String(
      row.id ??
        row._id ??
        row.programId ??
        `${fallbackPrefix}-${index + 1}`,
    );
    const title = String(
      row.title ??
        row.name ??
        row.programName ??
        `Program ${index + 1}`,
    );
    const subtitle = String(
      row.subtitle ??
        row.description ??
        'Continue learning with this program.',
    );
    const imageUrl =
      (row.cardImage as string | undefined) ??
      (row.image as string | undefined) ??
      (row.imageUrl as string | undefined) ??
      (row.thumbnail as string | undefined) ??
      (row.programImage as string | undefined);
    const courses = row.coursesCount ?? row.courses ?? row.noOfCourses;
    const topics = row.topicsCount ?? row.topics ?? row.noOfTopics;
    const meta =
      courses != null && topics != null
        ? `${String(courses)} courses - ${String(topics)} topics`
        : undefined;
    return { id, title, subtitle, imageUrl, meta };
  });
}

type ProgramsState = {
  assigned: Program[];
  explore: Program[];
  loading: boolean;
  error: string | null;
  insights: InsightsReport | null;
  insightsLoading: boolean;
  programInfo: (Program & Record<string, unknown>) | null;
  programInfoLoading: boolean;
  paymentLoading: boolean;
};

const initialState: ProgramsState = {
  assigned: [],
  explore: [],
  loading: false,
  error: null,
  insights: null,
  insightsLoading: false,
  programInfo: null,
  programInfoLoading: false,
  paymentLoading: false,
};

export const fetchPrograms = createAsyncThunk(
  'programs/fetch',
  async (userId: string | undefined, { rejectWithValue }) => {
    try {
      if (!userId) {
        return rejectWithValue('User ID missing. Please sign in again.');
      }

      const [assignedRes, exploreRes] = await Promise.all([
        authHttp.get(`/api/programs/getUserPrograms/${userId}`),
        authHttp.get('/api/programs/getPrograms'),
      ]);
      return {
        assigned: toProgramList(assignedRes.data, 'assigned'),
        explore: toProgramList(exploreRes.data, 'explore'),
      };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const fetchLearnerInsights = createAsyncThunk(
  'programs/fetchInsights',
  async (payload: { programId: string; userId: string }, { rejectWithValue }) => {
    try {
      const res = await authHttp.post('/api/adminDashboard/getUserReport', payload);
      return res.data as InsightsReport;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const fetchProgramInfo = createAsyncThunk(
  'programs/fetchProgramInfo',
  async (programId: string, { rejectWithValue }) => {
    try {
      const res = await authHttp.get(`/api/programs/getProgramInfo/${programId}`);
      // Backend returns { status, message, data: programInfo }
      const d = (res?.data?.data ?? res?.data?.program ?? res?.data) as Record<string, unknown>;
      return {
        id: String(d._id ?? d.id ?? programId),
        title: String(d.name ?? d.title ?? 'Program'),
        subtitle: String(d.description ?? d.subtitle ?? ''),
        price: Number(d.price ?? 0),
        name: String(d.name ?? d.title ?? 'Program'),
        imageUrl: (d.cardImage ?? d.image ?? d.imageUrl) as string | undefined,
        ...d,
      } as Program & Record<string, unknown>;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const createRazorpayOrder = createAsyncThunk(
  'programs/createOrder',
  async (
    payload: {
      firstName: string; email: string; phoneNumber: string;
      amount: number; programName: string; programId: string; fullPayment: boolean;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await axios.post(
        `${env.authBaseUrl}/api/checkout/generateOrderId`,
        payload,
        { timeout: 30_000 },
      );
      return res.data as { id: string; amount: number; currency: string };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const addProgramPayment = createAsyncThunk(
  'programs/addPayment',
  async (
    payload: {
      firstName: string; email: string; phoneNumber: string;
      transactionId: string; orderId: string;
      programId: string; programName: string; amount: number;
      outsideUser?: boolean; fullPayment?: boolean;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await authHttp.post('/api/checkout/addProgramPayment', payload);
      return res.data;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

const programsSlice = createSlice({
  name: 'programs',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPrograms.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPrograms.fulfilled, (state, action) => {
        state.loading = false;
        state.assigned = action.payload.assigned;
        state.explore = action.payload.explore;
      })
      .addCase(fetchPrograms.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Unable to load programs';
      })
      .addCase(fetchLearnerInsights.pending, (state) => {
        state.insightsLoading = true;
        state.insights = null;
      })
      .addCase(fetchLearnerInsights.fulfilled, (state, action) => {
        state.insightsLoading = false;
        state.insights = action.payload;
      })
      .addCase(fetchLearnerInsights.rejected, (state) => {
        state.insightsLoading = false;
      })
      .addCase(fetchProgramInfo.pending, (state) => {
        state.programInfoLoading = true;
        state.programInfo = null;
      })
      .addCase(fetchProgramInfo.fulfilled, (state, action) => {
        state.programInfoLoading = false;
        state.programInfo = action.payload;
      })
      .addCase(fetchProgramInfo.rejected, (state) => {
        state.programInfoLoading = false;
      })
      .addCase(addProgramPayment.pending, (state) => { state.paymentLoading = true; })
      .addCase(addProgramPayment.fulfilled, (state) => { state.paymentLoading = false; })
      .addCase(addProgramPayment.rejected, (state) => { state.paymentLoading = false; });
  },
});

export default programsSlice.reducer;
