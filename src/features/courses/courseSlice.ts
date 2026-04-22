import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authHttp, ilearnHttp } from '../../services/http/clients';
import { parseAxiosError } from '../../utils/error/parseAxiosError';

export type VideoItem = {
  _id: string;
  title: string;
  embedUrl: string;
  duration?: number;
};

export type CourseItem = {
  _id: string;
  title: string;
  courseImage?: string;
  duration?: string;
  /** Pre-computed completion % from the API — shown immediately before progress is fetched */
  percentage: number;
  videos: VideoItem[];
};

export type VideoProgressRecord = {
  videoId: string;
  completed: boolean;
};

/** A document or scenario attached to a course */
export type CourseDocument = {
  _id: string;
  documentType: string;          // "document" | "Scenarios" (case varies by server)
  visibility: boolean;
  document: { link: string; name: string; size?: number };
  documentName?: string;
  documentSize?: number;
};

/** Returned from the scenario-submission upload step */
export type AssignmentDoc = {
  _id: string;
  relatedScenarioId: string | { _id: string };
  document: { key: string; link: string; name: string };
  createdAt?: string;
};

type CoursesState = {
  programTitle: string;
  courses: CourseItem[];
  /** keyed by courseId → array of progress records */
  videoProgress: Record<string, VideoProgressRecord[]>;
  /** keyed by courseId → course documents & scenarios */
  courseDocuments: Record<string, CourseDocument[]>;
  /** keyed by courseId → userId → submitted assignment docs */
  assignmentDocs: Record<string, Record<string, AssignmentDoc[]>>;
  loading: boolean;
  progressLoading: boolean;
  uploadLoading: boolean;
  error: string | null;
  progressError: string | null;
};

const initialState: CoursesState = {
  programTitle: '',
  courses: [],
  videoProgress: {},
  courseDocuments: {},
  assignmentDocs: {},
  loading: false,
  progressLoading: false,
  uploadLoading: false,
  error: null,
  progressError: null,
};

export const fetchProgramCoursesWithVideos = createAsyncThunk(
  'courses/fetchProgramCoursesWithVideos',
  async (programId: string, { rejectWithValue }) => {
    try {
      const res = await authHttp.get(`api/programs/getProgramCoursesWithVideos/${programId}`);
      const payload = (res?.data?.data ?? res?.data ?? {}) as Record<string, unknown>;
      const rawCourses = Array.isArray(payload.courses)
        ? payload.courses
        : Array.isArray(payload)
          ? payload
          : [];
      const courses = rawCourses.map((c, cIndex) => {
        const row = c as Record<string, unknown>;
        const rawVideos = Array.isArray(row.videos) ? row.videos : [];
        // Mirror web: only include videos where visibility === true
        const videos = rawVideos
          .filter((v) => {
            const video = v as Record<string, unknown>;
            // Keep if visibility is explicitly true OR if the field is absent (backwards compat)
            return video.visibility === true || video.visibility === undefined;
          })
          .map((v, vIndex) => {
            const video = v as Record<string, unknown>;
            return {
              _id: String(video._id ?? `video-${cIndex + 1}-${vIndex + 1}`),
              title: String(video.title ?? video.name ?? `Video ${vIndex + 1}`),
              embedUrl: String(video.embedUrl ?? video.videoUrl ?? ''),
              duration: Number(video.duration ?? 0) || undefined,
            };
          });
        // percentage comes from the API (pre-computed by backend) — same as web's course.percentage
        const percentage = Math.round(Number(row.percentage ?? row.progress ?? 0));
        return {
          _id: String(row._id ?? `course-${cIndex + 1}`),
          title: String(row.title ?? row.name ?? `Course ${cIndex + 1}`),
          courseImage: (row.courseImage as string | undefined) ?? (row.image as string | undefined),
          duration: row.duration ? String(row.duration) : undefined,
          percentage,
          videos,
        };
      });
      // Extract documents/scenarios per course (same as web fetchProgramCoursesWithVideos reducer)
      const courseDocuments: Record<string, CourseDocument[]> = {};
      rawCourses.forEach((c) => {
        const row = c as Record<string, unknown>;
        const id = String(row._id ?? '');
        if (!id) return;
        const docs = Array.isArray(row.documents) ? row.documents : [];
        courseDocuments[id] = docs as CourseDocument[];
      });

      return {
        programTitle: String(payload.name ?? payload.title ?? 'Program'),
        courses,
        courseDocuments,
      };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/**
 * POST /category/getVideosProgress
 * Returns completion records for all videos in a course.
 * Mirrors web's fetchVideoProgress thunk in courseSlice.jsx.
 */
export const fetchVideoProgress = createAsyncThunk(
  'courses/fetchVideoProgress',
  async (
    params: { courseId: string; userId: string },
    { rejectWithValue },
  ) => {
    try {
      if (!params.userId) {
        console.warn('[fetchVideoProgress] userId empty — skipping API call');
        return { courseId: params.courseId, records: [] };
      }
      console.warn(`[fetchVideoProgress] POST getVideosProgress courseId=${params.courseId} userId=${params.userId}`);
      const res = await ilearnHttp.post('/category/getVideosProgress', {
        courseId: params.courseId,
        userId: params.userId,
      });
      console.warn(`[fetchVideoProgress] response records=${JSON.stringify(res?.data?.data)?.slice(0, 120)}`);
      // Backend returns { data: [...] } where each item has videoId + completed
      const raw = res?.data?.data ?? res?.data ?? [];
      const records: VideoProgressRecord[] = (Array.isArray(raw) ? raw : []).map((item) => {
        const r = item as Record<string, unknown>;
        return {
          videoId: String(r.videoId ?? r._id ?? ''),
          completed: r.completed === true,
        };
      });
      return { courseId: params.courseId, records };
    } catch (e) {
      // Store error in Redux so the UI can show it if needed
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const submitVideoAudit = createAsyncThunk(
  'courses/submitVideoAudit',
  async (
    payload: {
      userId: string;
      courseId: string;
      videoId: string;
      videoDuration: number;
      videoProgress: number;
    },
    { rejectWithValue },
  ) => {
    try {
      // Web sends videoDuration/videoProgress as strings — mirror exactly
      await ilearnHttp.post('/category/videoAudit', {
        userId: payload.userId,
        courseId: payload.courseId,
        videoId: payload.videoId,
        videoDuration: String(payload.videoDuration),
        videoProgress: String(payload.videoProgress),
      });
      return { videoId: payload.videoId, videoProgress: payload.videoProgress };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/**
 * Step 1 of scenario submission: upload the file to iLearn storage.
 * POST /category/addCourseDocument (multipart, field name: courseDocument)
 * Returns { key, link, name }
 */
export const uploadScenarioFile = createAsyncThunk(
  'courses/uploadScenarioFile',
  async (
    payload: { formData: FormData },
    { rejectWithValue },
  ) => {
    try {
      const res = await ilearnHttp.post('/category/addCourseDocument', payload.formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data?.fileInfo as { key: string; link: string; name: string };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/**
 * Step 2 of scenario submission: link the uploaded file to a scenario.
 * POST /assignmentDocuments/uploadAssignmentDocument
 */
export const createAssignmentDocument = createAsyncThunk(
  'courses/createAssignmentDocument',
  async (
    payload: {
      courseId: string;
      userId: string;
      relatedScenarioId: string;
      document: { key: string; link: string; name: string };
    },
    { rejectWithValue },
  ) => {
    try {
      await ilearnHttp.post('/assignmentDocuments/uploadAssignmentDocument', payload);
      return payload;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/**
 * Fetch previously submitted assignment docs for a course/user.
 * GET /assignmentDocuments/getAssignmentDocumentsByCourseAndUser/:courseId/:userId
 */
export const fetchAssignmentDocs = createAsyncThunk(
  'courses/fetchAssignmentDocs',
  async (
    params: { courseId: string; userId: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await ilearnHttp.get(
        `/assignmentDocuments/getAssignmentDocumentsByCourseAndUser/${params.courseId}/${params.userId}`,
      );
      const docs = (res.data?.data ?? []) as AssignmentDoc[];
      return { courseId: params.courseId, userId: params.userId, docs };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

const courseSlice = createSlice({
  name: 'courses',
  initialState,
  reducers: {
    clearCourses(state) {
      state.programTitle = '';
      state.courses = [];
      state.videoProgress = {};
      state.courseDocuments = {};
      state.assignmentDocs = {};
      state.loading = false;
      state.uploadLoading = false;
      state.error = null;
      state.progressError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProgramCoursesWithVideos.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProgramCoursesWithVideos.fulfilled, (state, action) => {
        state.loading = false;
        state.programTitle = action.payload.programTitle;
        state.courses = action.payload.courses;
        // Store documents per course (web does the same in its reducer)
        Object.assign(state.courseDocuments, action.payload.courseDocuments);
      })
      .addCase(fetchProgramCoursesWithVideos.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Unable to load program courses';
      })
      .addCase(fetchVideoProgress.pending, (state) => {
        state.progressLoading = true;
        state.progressError = null;
      })
      .addCase(fetchVideoProgress.fulfilled, (state, action) => {
        state.progressLoading = false;
        state.progressError = null;
        state.videoProgress[action.payload.courseId] = action.payload.records;
      })
      .addCase(fetchVideoProgress.rejected, (state, action) => {
        state.progressLoading = false;
        state.progressError = (action.payload as string) || 'Failed to load video progress';
      })
      .addCase(uploadScenarioFile.pending, (state) => { state.uploadLoading = true; })
      .addCase(uploadScenarioFile.fulfilled, (state) => { state.uploadLoading = false; })
      .addCase(uploadScenarioFile.rejected, (state) => { state.uploadLoading = false; })
      .addCase(createAssignmentDocument.pending, (state) => { state.uploadLoading = true; })
      .addCase(createAssignmentDocument.fulfilled, (state) => { state.uploadLoading = false; })
      .addCase(createAssignmentDocument.rejected, (state) => { state.uploadLoading = false; })
      .addCase(fetchAssignmentDocs.fulfilled, (state, action) => {
        const { courseId, userId, docs } = action.payload;
        if (!state.assignmentDocs[courseId]) state.assignmentDocs[courseId] = {};
        state.assignmentDocs[courseId][userId] = docs;
      });
  },
});

export const { clearCourses } = courseSlice.actions;
export default courseSlice.reducer;
