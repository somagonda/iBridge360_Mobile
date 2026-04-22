import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { capabilityHttp } from '../../services/http/clients';
import { parseAxiosError } from '../../utils/error/parseAxiosError';

export type CapabilityQuestion = {
  id: number;
  question: string;
  description?: string;
  questiontype_id: number;
  choices?: Array<{ choice_id: number; choice: string }>;
  image_location?: string;
  audio_location?: string;
  video_location?: string;
};

export type CapabilityTopic = {
  id: string;
  name: string;
  acronym: string;
  imageUrl: string;
  totalQuestions: number;
  testsTaken: number;
};

export type ComplexityLevel = {
  id: string;
  name: string;
  acronym: string;
};

export type AssignedTest = {
  id: string;
  title: string;
  topic: string;
  skill: string;
  date: string;
  questionpaperid: string;
  user_id: string;
};

type CapabilityState = {
  topics: CapabilityTopic[];
  assignedTests: AssignedTest[];
  complexityLevels: ComplexityLevel[];
  complexityLoading: boolean;
  questions: CapabilityQuestion[];
  testId: string | null;
  loading: boolean;
  error: string | null;
  info: string | null;
  userResults: TestResultSummary[];
  userResultsLoading: boolean;
  resultSheet: ResultSheetItem[];
  resultSheetLoading: boolean;
};

const initialState: CapabilityState = {
  topics: [],
  assignedTests: [],
  complexityLevels: [],
  complexityLoading: false,
  questions: [],
  testId: null,
  loading: false,
  error: null,
  info: null,
  userResults: [],
  userResultsLoading: false,
  resultSheet: [],
  resultSheetLoading: false,
};

/** GET /dashboard/:userId — returns topics with full metadata */
export const fetchTopics = createAsyncThunk(
  'capability/fetchTopics',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await capabilityHttp.get(`dashboard/${userId}`);
      // API returns either an array directly, or wrapped { topics: [...] } or { userTopicsData: [...] }
      const raw = res?.data;
      let topics: unknown[] = [];
      if (Array.isArray(raw)) {
        topics = raw;
      } else if (Array.isArray(raw?.topics)) {
        topics = raw.topics;
      } else if (Array.isArray(raw?.userTopicsData)) {
        topics = raw.userTopicsData;
      } else if (Array.isArray(raw?.message)) {
        topics = raw.message;
      }

      const mapped = topics.map((t, index): CapabilityTopic => {
        const row = t as Record<string, unknown>;
        return {
          id: String(row.topic_id ?? row.id ?? `topic-${index + 1}`),
          name: String(row.topic ?? row.name ?? `Topic ${index + 1}`),
          acronym: String(row.acronym ?? ''),
          imageUrl: String(row.image_url ?? ''),
          totalQuestions: Number(row.total_questions ?? row.totalQuestions ?? 0),
          testsTaken: Number(row.tests_taken ?? row.testsTaken ?? 0),
        };
      });
      // Deduplicate by id — API can return the same topic_id more than once
      const seen = new Set<string>();
      return mapped.filter((t) => {
        if (seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
      });
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/** GET /assigntests/incomplete/:userId — mentor-assigned tests (matches web) */
export const fetchAssignedTests = createAsyncThunk(
  'capability/fetchAssignedTests',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await capabilityHttp.get(`assigntests/incomplete/${userId}`);
      const payload = (res?.data?.message ?? res?.data ?? []) as unknown[];
      const list = Array.isArray(payload) ? payload : [];
      const assignedMapped = list.map((t, index) => {
        const row = t as Record<string, unknown>;
        return {
          id: String(row.test_id ?? row.id ?? `assigned-${index + 1}`),
          title: String(row.questionpaper ?? row.topic ?? row.title ?? `Assigned Test ${index + 1}`),
          topic: String(row.topic ?? ''),
          skill: String(row.skill ?? ''),
          date: String(row.date ?? row.insertedDate ?? ''),
          questionpaperid: String(row.questionpaperid ?? ''),
          user_id: String(row.user_id ?? ''),
        };
      });
      // Deduplicate by id
      const assignedSeen = new Set<string>();
      return assignedMapped.filter((t) => {
        if (assignedSeen.has(t.id)) return false;
        assignedSeen.add(t.id);
        return true;
      });
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/**
 * GET /complexity/user?topicId=&id=
 * Fetches the real complexity/skill levels for a topic + user from the API.
 * Falls back to the 3 standard levels if the API returns nothing usable.
 */
export const fetchComplexityLevels = createAsyncThunk(
  'capability/fetchComplexityLevels',
  async (
    params: { topicId: string; userId: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await capabilityHttp.get(
        `complexity/user?topicId=${params.topicId}&id=${params.userId}`,
      );
      const raw = res?.data;
      const list: unknown[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
          ? raw.data
          : Array.isArray(raw?.complexData)
            ? raw.complexData
            : [];

      if (list.length === 0) {
        // API returned nothing — fall back to standard three levels
        return defaultComplexityLevels();
      }

      return list.map((item, index): ComplexityLevel => {
        const row = item as Record<string, unknown>;
        return {
          id: String(row.id ?? row.skill_id ?? `level-${index + 1}`),
          name: String(row.name ?? row.skill ?? `Level ${index + 1}`),
          acronym: String(
            row.acronym ??
            deriveAcronym(String(row.name ?? row.skill ?? ''), index),
          ),
        };
      });
    } catch (e) {
      // On error return the standard fallback so the UI is still usable
      return defaultComplexityLevels();
    }
  },
);

function deriveAcronym(name: string, index: number): string {
  const lower = name.toLowerCase();
  if (lower.includes('beg')) return 'B';
  if (lower.includes('int') || lower.includes('mid')) return 'I';
  if (lower.includes('adv') || lower.includes('exp')) return 'A';
  return String.fromCharCode(65 + index); // A, B, C...
}

function defaultComplexityLevels(): ComplexityLevel[] {
  return [
    { id: '1', name: 'Beginner', acronym: 'B' },
    { id: '2', name: 'Intermediate', acronym: 'I' },
    { id: '3', name: 'Advanced', acronym: 'A' },
  ];
}

/**
 * GET /testquestions?topicId=&skillId=  then  POST /tests
 * Checks for enough questions (≥10) before proceeding.
 */
export const fetchTestQuestions = createAsyncThunk(
  'capability/fetchTestQuestions',
  async (
    payload: {
      topicId: string;
      skillId: string;
      userId: string;
      acronym?: string;
      skill?: string;
    },
    { rejectWithValue },
  ) => {
    try {
      const questionRes = await capabilityHttp.get(
        `testquestions/?topicId=${payload.topicId}&skillId=${payload.skillId}`,
      );
      const raw = questionRes?.data;
      const questions = (
        Array.isArray(raw?.message) ? raw.message : Array.isArray(raw) ? raw : []
      ) as CapabilityQuestion[];

      if (questions.length < 10) {
        return rejectWithValue(
          `Not enough questions available (${questions.length} found). Please choose a different topic or level.`,
        );
      }

      const createRes = await capabilityHttp.post('tests', {
        userId: payload.userId,
        topicId: payload.topicId,
        skillId: payload.skillId,
        acronym: payload.acronym ?? '',
        skill: payload.skill ?? '',
      });
      return {
        questions,
        testId: String(createRes?.data ?? ''),
      };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

// ── Result types ─────────────────────────────────────────────────────────────

export type TestResultSummary = {
  test_id: string;
  topicname: string;
  skill_level: string;
  insertedDate: string;
  correct: number;
  wrong: number;
  non: number;
  total: number;
};

export type ResultSheetItem = {
  question_id: number;
  description: string;
  question_type_id: number;
  questiontype_id: number;
  userResult: 'Correct' | 'Wrong' | 'Non-Gradable';
  choice_name?: string[];
  actual_answer?: string[];
  user_answer?: string[];
  user_query?: string;
  audio_location?: string;
  answeredAudio?: string;
  video_location?: string;
  answeredVideo?: string;
  userFile?: string | string[];
  feedback?: string;
  level?: string;
  user_id?: number;
  user_answer_id?: string;
  insertedDate?: string;
  topicname?: string;
  test_id?: string;
};

/** GET /userresults/:userId — list of all test summaries for the user */
export const fetchUserResults = createAsyncThunk(
  'capability/fetchUserResults',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await capabilityHttp.get(`userresults/${userId}`);
      const raw = res?.data;
      const list: unknown[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.message)
        ? raw.message
        : [];
      return list as TestResultSummary[];
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/** GET /useranswer?iduser=&idtest= — full result sheet for one test */
export const fetchResultSheet = createAsyncThunk(
  'capability/fetchResultSheet',
  async (params: { userId: string; testId: string }, { rejectWithValue }) => {
    try {
      console.warn('[fetchResultSheet] iduser:', params.userId, '| idtest:', params.testId);
      const res = await capabilityHttp.get(
        `useranswer?iduser=${params.userId}&idtest=${params.testId}`,
      );
      const raw = res?.data;
      const list: unknown[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.message)
        ? raw.message
        : [];
      console.warn('[fetchResultSheet] rows returned:', list.length);
      return list as ResultSheetItem[];
    } catch (e) {
      const msg = parseAxiosError(e).message;
      console.warn('[fetchResultSheet] failed:', msg);
      return rejectWithValue(msg);
    }
  },
);

/**
 * GET /testquestions/predefined/?paperId=
 * Used for mentor-assigned tests — bypasses difficulty selection.
 * The test_id already exists in the assigned test record, so it is passed in directly.
 */
export const fetchPredefinedTestQuestions = createAsyncThunk(
  'capability/fetchPredefinedTestQuestions',
  async (
    params: { paperId: string; testId: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await capabilityHttp.get(
        `testquestions/predefined/?paperId=${params.paperId}`,
      );
      const raw = res?.data;
      const questions = (
        Array.isArray(raw?.message) ? raw.message : Array.isArray(raw) ? raw : []
      ) as CapabilityQuestion[];

      if (questions.length === 0) {
        return rejectWithValue('No questions found for this assigned test.');
      }

      return { questions, testId: params.testId };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const submitTestAnswers = createAsyncThunk(
  'capability/submitTestAnswers',
  async (answers: Record<string, unknown>[], { rejectWithValue }) => {
    try {
      // Debug — inspect the first answer to confirm userid / testid before sending
      if (answers.length > 0) {
        const { userid, testid, questionId } = answers[0] as Record<string, unknown>;
        console.warn('[submitTestAnswers] payload[0] userid:', userid, '| testid:', testid, '| questionId:', questionId, '| total answers:', answers.length);
      }
      await capabilityHttp.post('testquestions', answers);
      console.warn('[submitTestAnswers] POST /testquestions succeeded');
      return true;
    } catch (e) {
      const msg = parseAxiosError(e).message;
      console.warn('[submitTestAnswers] POST /testquestions failed:', msg);
      return rejectWithValue(msg);
    }
  },
);

const capabilitySlice = createSlice({
  name: 'capability',
  initialState,
  reducers: {
    clearCapabilityError(state) {
      state.error = null;
    },
    clearCapabilityInfo(state) {
      state.info = null;
    },
    clearComplexityLevels(state) {
      state.complexityLevels = [];
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchTopics
      .addCase(fetchTopics.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTopics.fulfilled, (state, action) => {
        state.loading = false;
        state.topics = action.payload;
      })
      .addCase(fetchTopics.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to load topics';
      })
      // fetchAssignedTests
      .addCase(fetchAssignedTests.fulfilled, (state, action) => {
        state.assignedTests = action.payload;
      })
      // fetchComplexityLevels
      .addCase(fetchComplexityLevels.pending, (state) => {
        state.complexityLoading = true;
      })
      .addCase(fetchComplexityLevels.fulfilled, (state, action) => {
        state.complexityLoading = false;
        state.complexityLevels = action.payload;
      })
      .addCase(fetchComplexityLevels.rejected, (state) => {
        state.complexityLoading = false;
        // fallback already returned from thunk, this path is rare
        state.complexityLevels = [
          { id: '1', name: 'Beginner', acronym: 'B' },
          { id: '2', name: 'Intermediate', acronym: 'I' },
          { id: '3', name: 'Advanced', acronym: 'A' },
        ];
      })
      // fetchTestQuestions
      .addCase(fetchTestQuestions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTestQuestions.fulfilled, (state, action) => {
        state.loading = false;
        state.questions = action.payload.questions;
        state.testId = action.payload.testId;
      })
      .addCase(fetchTestQuestions.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to start test';
      })
      // fetchPredefinedTestQuestions (assigned tests — no difficulty selection)
      .addCase(fetchPredefinedTestQuestions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPredefinedTestQuestions.fulfilled, (state, action) => {
        state.loading = false;
        state.questions = action.payload.questions;
        state.testId = action.payload.testId;
      })
      .addCase(fetchPredefinedTestQuestions.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to load assigned test questions';
      })
      // fetchUserResults
      .addCase(fetchUserResults.pending, (state) => {
        state.userResultsLoading = true;
      })
      .addCase(fetchUserResults.fulfilled, (state, action) => {
        state.userResultsLoading = false;
        state.userResults = action.payload;
      })
      .addCase(fetchUserResults.rejected, (state) => {
        state.userResultsLoading = false;
      })
      // fetchResultSheet
      .addCase(fetchResultSheet.pending, (state) => {
        state.resultSheetLoading = true;
        state.resultSheet = [];
      })
      .addCase(fetchResultSheet.fulfilled, (state, action) => {
        state.resultSheetLoading = false;
        state.resultSheet = action.payload;
      })
      .addCase(fetchResultSheet.rejected, (state) => {
        state.resultSheetLoading = false;
      })
      // submitTestAnswers
      .addCase(submitTestAnswers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(submitTestAnswers.fulfilled, (state) => {
        state.loading = false;
        state.info = 'Test submitted successfully.';
      })
      .addCase(submitTestAnswers.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to submit answers';
      });
  },
});

export const { clearCapabilityError, clearCapabilityInfo, clearComplexityLevels } =
  capabilitySlice.actions;
export default capabilitySlice.reducer;
