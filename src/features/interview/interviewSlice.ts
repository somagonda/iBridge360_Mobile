import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { capabilityHttp } from '../../services/http/clients';
import { parseAxiosError } from '../../utils/error/parseAxiosError';
import { capabilityMultipartPost } from './capabilityMultipart';
import { parseAssessmentStructure } from './assessmentStructure';

const deriveQuestionTimer = (questionText: string | undefined) => {
  if (!questionText) return 0;
  return Math.max(1, Math.round(questionText.length / 10));
};

export type InterviewQuestionSet = {
  id: string;
  title: string;
  count: number;
  imageUrl?: string;
  assessmentStructure: 'classic' | 'sectioned';
};

export type SectionQuestion = Record<string, unknown> & {
  questionId: string | number | null;
  question: string;
  questionSubtype?: string;
  /** Per-question listening clip (bank / paper); falls back to section passageAudioUrl. */
  passageAudioUrl?: string;
  /** Per-question reading passage; falls back to section passageText. */
  passageText?: string;
  options?: Array<{ id?: string | number; value?: string; label?: string; text?: string }>;
};

export type InterviewSection = {
  sectionType?: string;
  /** Section-level listening URL when questions share one clip. */
  passageAudioUrl?: string;
  /** Section-level reading passage when shared across questions. */
  passageText?: string;
  questions?: SectionQuestion[];
};

export type InterviewResultRow = {
  id: string;
  status: string;
  interviewName?: string;
  /** Raw date string from API (ISO or parseable); shown in results list when present */
  occurredAt?: string;
};

export type InterviewSubmissionRow = Record<string, unknown>;

type InterviewLoading = {
  questionSets: boolean;
  sessionStart: boolean;
  audioSubmit: boolean;
  snapshotSubmit: boolean;
  questions: boolean;
  submissions: boolean;
};

type InterviewState = {
  questionSets: InterviewQuestionSet[];
  results: InterviewResultRow[];
  interviewSections: InterviewSection[];
  interviewQuestions: SectionQuestion[];
  assessmentStructure: 'classic' | 'sectioned';
  question: string | null;
  interviewSessionId: string | null;
  currentQuestionIndex: number;
  selectInterviewName: string | null;
  submissions: InterviewSubmissionRow[];
  loading: InterviewLoading;
  status: 'idle' | 'loadingSets' | 'starting' | 'error';
  error: string | null;
};

const initialLoading: InterviewLoading = {
  questionSets: false,
  sessionStart: false,
  audioSubmit: false,
  snapshotSubmit: false,
  questions: false,
  submissions: false,
};

const initialState: InterviewState = {
  questionSets: [],
  results: [],
  interviewSections: [],
  interviewQuestions: [],
  assessmentStructure: 'classic',
  question: null,
  interviewSessionId: null,
  currentQuestionIndex: 0,
  selectInterviewName: null,
  submissions: [],
  loading: { ...initialLoading },
  status: 'idle',
  error: null,
};

function toSafeArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const knownKeys = [
      'questionSets',
      'interviewQuestionSetsData',
      'interviewSessionsData',
      'interviewSessions',
      'data',
      'message',
      'results',
    ];
    for (const key of knownKeys) {
      if (Array.isArray(obj[key])) return obj[key] as unknown[];
    }
    if (obj.data && typeof obj.data === 'object') {
      const inner = obj.data as Record<string, unknown>;
      if (Array.isArray(inner.questionSets)) return inner.questionSets;
      if (Array.isArray(inner.interviewSessions)) return inner.interviewSessions;
      if (Array.isArray(inner.data)) return inner.data;
    }
    const found = Object.values(obj).find((v) => Array.isArray(v));
    if (Array.isArray(found)) return found;
  }
  return [];
}

/** Matches web interview reports: `interview_name`, `interviewName`, then common fallbacks. */
function pickInterviewSessionDisplayName(row: Record<string, unknown>): string | undefined {
  const candidates = [
    row.interview_name,
    row.interviewName,
    row.interviewTitle,
    row.questionSetTitle,
    row.questionSetName,
    row.topicTitle,
    row.interviewTopic,
    row.simulatorTitle,
    row.title,
  ];
  for (const c of candidates) {
    if (c != null && String(c).trim() !== '') return String(c).trim();
  }
  return undefined;
}

function normalizeQuestion(q: Record<string, unknown>): SectionQuestion {
  const questionId = (q.questionId ?? q.id ?? q._id ?? null) as string | number | null;
  const questionText = String(q.question ?? q.questionText ?? q.text ?? q.title ?? '');
  return { ...q, questionId, question: questionText };
}

export const fetchQuestionSets = createAsyncThunk(
  'interview/fetchQuestionSets',
  async (_, { rejectWithValue }) => {
    try {
      const res = await capabilityHttp.get('interviewSimulator/interviewQuestionSets');
      const list = toSafeArray(res?.data);
      return list.map((item, index) => {
        const row = (item ?? {}) as Record<string, unknown>;
        const structure = parseAssessmentStructure(
          row.assessmentStructure ?? row.assessment_structure,
        );
        return {
          id: String(row.questionSetId ?? row.id ?? `set-${index + 1}`),
          title: String(
            row.interviewName ?? row.title ?? row.name ?? `Interview Set ${index + 1}`,
          ),
          count: Number(row.noOfQuestions ?? row.questionsCount ?? row.questionCount ?? row.count ?? 0),
          imageUrl: String(row.imageLogo ?? row.imageUrl ?? ''),
          assessmentStructure: structure,
        } satisfies InterviewQuestionSet;
      });
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const beginInterviewSession = createAsyncThunk(
  'interview/beginInterviewSession',
  async (questionSetId: string, { getState, rejectWithValue }) => {
    try {
      const userId = (getState() as { auth: { capabilityUser?: { userid?: string } } }).auth
        ?.capabilityUser?.userid;
      if (!userId) throw new Error('User not authenticated. Please log in.');

      const questionsResponse = await capabilityHttp.get(
        `interviewSimulator/interviewQuestions/${questionSetId}`,
      );
      const questionsBody = questionsResponse?.data as Record<string, unknown>;

      const hasSections =
        Array.isArray(questionsBody?.sections) && (questionsBody.sections as unknown[]).length > 0;
      const explicitStructure = questionsBody?.assessmentStructure;
      const assessmentStructure =
        explicitStructure != null && String(explicitStructure).trim() !== ''
          ? parseAssessmentStructure(explicitStructure)
          : hasSections
            ? 'sectioned'
            : 'classic';

      let sections: InterviewSection[] = [];
      if (Array.isArray(questionsBody?.sections)) {
        sections = (questionsBody.sections as Record<string, unknown>[]).map((sec) => ({
          ...sec,
          questions: Array.isArray(sec.questions)
            ? (sec.questions as Record<string, unknown>[]).map((q) => normalizeQuestion(q))
            : [],
        })) as InterviewSection[];
      }

      let rawQuestions: unknown[] | null = null;
      if (Array.isArray(questionsBody)) rawQuestions = questionsBody;
      else if (Array.isArray(questionsBody?.questions)) rawQuestions = questionsBody.questions as unknown[];
      else if (Array.isArray(questionsBody?.data)) rawQuestions = questionsBody.data as unknown[];
      else if (assessmentStructure === 'sectioned') rawQuestions = [];
      else {
        const arr = Object.values(questionsBody || {}).find((v) => Array.isArray(v));
        rawQuestions = arr ? (arr as unknown[]) : null;
      }

      if (!Array.isArray(rawQuestions)) {
        throw new Error('Unexpected questions response structure');
      }

      const questions = rawQuestions.map((q) => normalizeQuestion((q ?? {}) as Record<string, unknown>));

      if (assessmentStructure === 'sectioned') {
        const totalQ = sections.reduce((n, s) => n + (s.questions?.length || 0), 0);
        if (totalQ === 0) throw new Error('This assessment has no questions configured.');
      }

      const sessionResponse = await capabilityHttp.post('interviewSimulator/interviewSessions', {
        userId,
        questionSetId,
      });
      const sessionBody = sessionResponse?.data as Record<string, unknown> | number | string | null;
      let sessionId: string | number | null = null;
      if (sessionBody == null) throw new Error('Empty session response');
      if (typeof sessionBody === 'number' || typeof sessionBody === 'string') sessionId = sessionBody;
      else if (typeof sessionBody === 'object') {
        sessionId =
          (sessionBody.sessionId as string | number | undefined) ??
          (sessionBody.id as string | number | undefined) ??
          (sessionBody.data as { sessionId?: string; id?: string } | undefined)?.sessionId ??
          (sessionBody.data as { id?: string } | undefined)?.id ??
          null;
        if (!sessionId) {
          const maybe = Object.values(sessionBody).find(
            (v) => typeof v === 'number' || (typeof v === 'string' && v.length > 0 && v !== '[object Object]'),
          );
          if (maybe != null) sessionId = maybe as string | number;
        }
      }
      if (!sessionId) throw new Error('Could not extract session ID from response');

      if (assessmentStructure !== 'sectioned' && (!questions.length)) {
        throw new Error('This topic has no questions available.');
      }

      return {
        questionSetId,
        questions,
        sections,
        sessionId: String(sessionId),
        assessmentStructure: assessmentStructure === 'sectioned' ? 'sectioned' : 'classic',
      };
    } catch (e) {
      const msg =
        (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        (e as Error)?.message ??
        'Failed to start interview';
      return rejectWithValue(String(msg));
    }
  },
);

export const submitSectionQuestionAnswer = createAsyncThunk(
  'interview/submitSectionQuestionAnswer',
  async (
    params: {
      sessionId: string;
      questionId: string | number;
      selectedOptionIds?: string[];
      textAnswer?: string;
      skipped?: boolean;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await capabilityHttp.post('interviewSimulator/sectionQuestionSubmit', {
        sessionId: params.sessionId,
        questionId: params.questionId,
        selectedOptionIds: params.selectedOptionIds,
        textAnswer: params.textAnswer,
        ...(params.skipped === true ? { skipped: true } : {}),
      });
      return res.data;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

function fileUriForForm(uri: string): string {
  if (uri.startsWith('file://')) return uri;
  return `file://${uri}`;
}

export const submitAudioResponse = createAsyncThunk(
  'interview/submitAudioResponse',
  async (
    params: {
      sessionId: string;
      questionId: string | number;
      fileUri: string;
      mimeType?: string;
      fileName?: string;
    },
    { rejectWithValue },
  ) => {
    try {
      const uri = fileUriForForm(params.fileUri);
      const ext = params.fileName?.split('.').pop()?.toLowerCase();
      const name =
        params.fileName ??
        (ext === 'm4a' || ext === 'aac' ? 'response.m4a' : ext === 'mp4' ? 'response.mp4' : 'response.m4a');
      const type = params.mimeType ?? (name.endsWith('.mp4') ? 'audio/mp4' : 'audio/m4a');

      const formData = new FormData();
      (formData as any).append('audio', { uri, type, name });
      formData.append('sessionId', params.sessionId);
      formData.append('questionId', String(params.questionId));
      formData.append('client', 'icapability-mobile');

      const res = await capabilityMultipartPost('interviewSimulator/interviewResponses', formData);
      const body = await res.json();
      if (!res.ok) {
        const err = (body as { message?: string; error?: string })?.message
          ?? (body as { error?: string }).error
          ?? `Audio upload failed (${res.status})`;
        return rejectWithValue(String(err));
      }
      return body;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const submitSnapshot = createAsyncThunk(
  'interview/submitSnapshot',
  async (
    params: { sessionId: string; fileUri: string },
    { rejectWithValue },
  ) => {
    try {
      const uri = fileUriForForm(params.fileUri);
      const formData = new FormData();
      (formData as any).append('snapshot', {
        uri,
        type: 'image/jpeg',
        name: 'snapshot.jpg',
      });
      formData.append('sessionId', params.sessionId);
      formData.append('client', 'icapability-mobile');

      const res = await capabilityMultipartPost('interviewSimulator/capturedImages', formData);
      const body = await res.json();
      if (!res.ok) {
        const err = (body as { message?: string })?.message ?? `Snapshot failed (${res.status})`;
        return rejectWithValue(String(err));
      }
      return body;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const cancelInterviewSession = createAsyncThunk(
  'interview/cancelSession',
  async (sessionId: string, { rejectWithValue }) => {
    try {
      await capabilityHttp.delete(`interviewSimulator/interviewSessions/${sessionId}`);
      return sessionId;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const fetchInterviewSubmissions = createAsyncThunk(
  'interview/fetchInterviewSubmissions',
  async (params: { sessionId: string; userId: string }, { rejectWithValue }) => {
    try {
      const res = await capabilityHttp.get('interviewSimulator/interviewSubmissions', {
        params: { sessionId: params.sessionId, userId: params.userId },
      });
      const data = res?.data as { interviewSubmissions?: unknown[] };
      const list = Array.isArray(data?.interviewSubmissions) ? data.interviewSubmissions : [];
      return list as InterviewSubmissionRow[];
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const fetchInterviewResults = createAsyncThunk(
  'interview/fetchResults',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await capabilityHttp.get(`interviewSimulator/interviewSessions/${userId}`);
      const list = toSafeArray(res?.data);
      return list.map((item, index) => {
        const row = (item ?? {}) as Record<string, unknown>;
        const dateRaw =
          row.createdAt ??
          row.created_at ??
          row.sessionDate ??
          row.sessionCreatedAt ??
          row.session_created_at ??
          row.startDate ??
          row.interviewDate ??
          row.completedAt ??
          row.completed_at ??
          row.updatedAt ??
          row.updated_at ??
          row.startTime;
        const occurredAt =
          dateRaw != null && String(dateRaw).trim() !== '' ? String(dateRaw) : undefined;
        return {
          id: String(row.sessionId ?? row.id ?? `result-${index + 1}`),
          status: String(row.status ?? 'COMPLETED'),
          interviewName: pickInterviewSessionDisplayName(row),
          occurredAt,
        } satisfies InterviewResultRow;
      });
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

const interviewSlice = createSlice({
  name: 'interview',
  initialState,
  reducers: {
    setSelectInterviewName(state, action: PayloadAction<string | null>) {
      state.selectInterviewName = action.payload;
    },
    goToNextQuestion(state) {
      state.currentQuestionIndex += 1;
      const next = state.interviewQuestions[state.currentQuestionIndex];
      const qt = next?.question;
      state.question = typeof qt === 'string' ? qt : null;
      state.error = null;
    },
    resetInterviewRun(state) {
      state.interviewSections = [];
      state.interviewQuestions = [];
      state.assessmentStructure = 'classic';
      state.question = null;
      state.interviewSessionId = null;
      state.currentQuestionIndex = 0;
      state.submissions = [];
      state.loading = { ...initialLoading };
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchQuestionSets.pending, (state) => {
        state.loading.questionSets = true;
        state.error = null;
        state.status = 'loadingSets';
      })
      .addCase(fetchQuestionSets.fulfilled, (state, action) => {
        state.loading.questionSets = false;
        state.questionSets = action.payload;
        state.status = 'idle';
      })
      .addCase(fetchQuestionSets.rejected, (state, action) => {
        state.loading.questionSets = false;
        state.error = (action.payload as string) || 'Failed to load interview sets';
        state.status = 'error';
      })

      .addCase(beginInterviewSession.pending, (state) => {
        state.loading.sessionStart = true;
        state.loading.questions = true;
        state.status = 'starting';
        state.error = null;
      })
      .addCase(beginInterviewSession.fulfilled, (state, action) => {
        state.loading.sessionStart = false;
        state.loading.questions = false;
        state.status = 'idle';
        state.assessmentStructure =
          action.payload.assessmentStructure === 'sectioned' ? 'sectioned' : 'classic';
        state.interviewSections = action.payload.sections;
        state.interviewQuestions = action.payload.questions;
        state.interviewSessionId = action.payload.sessionId;
        state.currentQuestionIndex = 0;
        const firstQ =
          state.assessmentStructure === 'sectioned'
            ? state.interviewSections[0]?.questions?.[0]
            : state.interviewQuestions[0];
        const qtext = firstQ?.question;
        state.question = typeof qtext === 'string' ? qtext : null;
        state.error = null;
      })
      .addCase(beginInterviewSession.rejected, (state, action) => {
        state.loading.sessionStart = false;
        state.loading.questions = false;
        state.status = 'error';
        state.error = (action.payload as string) || 'Failed to start';
      })

      .addCase(submitAudioResponse.pending, (state) => {
        state.loading.audioSubmit = true;
      })
      .addCase(submitAudioResponse.fulfilled, (state) => {
        state.loading.audioSubmit = false;
      })
      .addCase(submitAudioResponse.rejected, (state, action) => {
        state.loading.audioSubmit = false;
        state.error = (action.payload as string) || 'Upload failed';
      })

      .addCase(submitSectionQuestionAnswer.pending, (state) => {
        state.loading.audioSubmit = true;
      })
      .addCase(submitSectionQuestionAnswer.fulfilled, (state) => {
        state.loading.audioSubmit = false;
      })
      .addCase(submitSectionQuestionAnswer.rejected, (state, action) => {
        state.loading.audioSubmit = false;
        state.error = (action.payload as string) || 'Submit failed';
      })

      .addCase(submitSnapshot.pending, (state) => {
        state.loading.snapshotSubmit = true;
      })
      .addCase(submitSnapshot.fulfilled, (state) => {
        state.loading.snapshotSubmit = false;
      })
      .addCase(submitSnapshot.rejected, (state) => {
        state.loading.snapshotSubmit = false;
      })

      .addCase(fetchInterviewResults.fulfilled, (state, action) => {
        state.results = action.payload;
      })
      .addCase(fetchInterviewSubmissions.pending, (state) => {
        state.loading.submissions = true;
      })
      .addCase(fetchInterviewSubmissions.fulfilled, (state, action) => {
        state.loading.submissions = false;
        state.submissions = action.payload;
      })
      .addCase(fetchInterviewSubmissions.rejected, (state, action) => {
        state.loading.submissions = false;
        state.error = (action.payload as string) || 'Failed to load report';
      });
  },
});

export const { setSelectInterviewName, goToNextQuestion, resetInterviewRun } = interviewSlice.actions;
export default interviewSlice.reducer;
