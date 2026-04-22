import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authHttp } from '../../services/http/clients';
import { secureStorage } from '../../services/security/secureStorage';
import { StorageKeys } from '../../services/security/storageKeys';
import { env } from '../../config/env';
import { parseAxiosError } from '../../utils/error/parseAxiosError';
import { compressIntroVideoForUpload } from '../../utils/aiCommunication/compressIntroVideo';

/** Metro / device logs — filter console by `[AIComm]` */
function logAiComm(phase: string, data: Record<string, unknown>) {
  try {
    const s = JSON.stringify(data);
    console.warn(`[AIComm] ${phase}`, s.length > 800 ? `${s.slice(0, 800)}…` : s);
  } catch {
    console.warn(`[AIComm] ${phase}`, String(data));
  }
}

/** Full URLs + reducer context (dev only — long lines). */
function logAiCommStrict(phase: string, lines: Record<string, string | null | undefined>) {
  /* global __DEV__ */
  if (typeof __DEV__ === 'undefined' || !__DEV__) return;
  console.warn(`[AIComm][STRICT] === ${phase} ===`);
  Object.entries(lines).forEach(([k, v]) => {
    if (v != null && v !== '') console.warn(`[AIComm][STRICT] ${k}:`, v);
  });
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type RiasecQuestion = {
  _id: string;
  questionText: string;
  category: 'R' | 'I' | 'A' | 'S' | 'E' | 'C';
};

// Keys are full category names as returned by the API:
// "Realistic" | "Investigative" | "Artistic" | "Social" | "Enterprising" | "Conventional"
export type RiasecCategoryScores = Record<string, number>;

export type RiasecResult = {
  _id?: string;
  userId: string;
  totalScore: number;
  categoryScores: RiasecCategoryScores;
  createdAt?: string;
};

export type AiCommunicationResult = {
  comunicationVideoURL?: string | null;
  aiFeedbackResponse?: string | null;
  aiCorrectedVersion?: string | null;
  aiTextToSpeechUrl?: string | null;
  performanceScore?: number | string | null;
};

type SelfDiscoveryState = {
  // RIASEC
  riasecQuestions: RiasecQuestion[];
  riasecQuestionsLoading: boolean;
  riasecResult: RiasecResult | null;
  riasecResultLoading: boolean;
  riasecSaving: boolean;
  riasecError: string | null;

  // AI Communication
  aiResult: AiCommunicationResult | null;
  /** S3 URL from last mobile upload; GET /getUserMatrixScore may lag behind DB — don't show old web video until this matches API */
  pendingIntroVideoUrl: string | null;
  aiLoading: boolean;
  aiUploading: boolean;
  aiUploadProgress: number;
  aiError: string | null;
};

const initialState: SelfDiscoveryState = {
  riasecQuestions: [],
  riasecQuestionsLoading: false,
  riasecResult: null,
  riasecResultLoading: false,
  riasecSaving: false,
  riasecError: null,

  aiResult: null,
  pendingIntroVideoUrl: null,
  aiLoading: false,
  aiUploading: false,
  aiUploadProgress: 0,
  aiError: null,
};

// ─── RIASEC Thunks ────────────────────────────────────────────────────────────

export const fetchRiasecQuestions = createAsyncThunk(
  'selfDiscovery/fetchRiasecQuestions',
  async (_, { rejectWithValue }) => {
    try {
      const res = await authHttp.get('/api/RIASECTestQuestions/getRIASECTestQuestions');
      const data = res?.data;
      return (Array.isArray(data) ? data : data?.message ?? []) as RiasecQuestion[];
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const fetchRiasecResult = createAsyncThunk(
  'selfDiscovery/fetchRiasecResult',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await authHttp.get(
        `/api/RIASECTestQuestions/getRIASECTestResultByUserId/${userId}`,
      );
      const data = res?.data;
      const list = Array.isArray(data) ? data : Array.isArray(data?.message) ? data.message : [];
      return (list.length > 0 ? list[0] : null) as RiasecResult | null;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const saveRiasecResult = createAsyncThunk(
  'selfDiscovery/saveRiasecResult',
  async (
    payload: { userId: string; totalScore: number; categoryScores: RiasecCategoryScores },
    { rejectWithValue },
  ) => {
    try {
      const res = await authHttp.post(
        '/api/RIASECTestQuestions/saveRIASECTestResult',
        payload,
      );
      return (res?.data?.result ?? payload) as RiasecResult;
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

// ─── AI Communication Thunks ─────────────────────────────────────────────────

/** Compare two stored intro video URLs (Hermes-safe top-level function for use in reducers). */
function sameIntroVideoUrl(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  return String(a).trim() === String(b).trim();
}

async function fetchMatrixScorePayload(userId: string): Promise<AiCommunicationResult> {
  const fetchRes = await authHttp.get(`/api/UserAnswersAndScores/getUserMatrixScore/${userId}`);
  const top = fetchRes?.data as Record<string, unknown> | undefined;
  const raw = top?.data;
  const fd = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    comunicationVideoURL: (fd.comunicationVideoURL as string) ?? null,
    aiFeedbackResponse: (fd.aiFeedbackResponse as string) ?? null,
    aiCorrectedVersion: (fd.aiCorrectedVersion as string) ?? null,
    aiTextToSpeechUrl: (fd.aiTextToSpeechUrl as string) ?? null,
    performanceScore: (fd.performanceScore as number | string) ?? null,
  };
}

export const uploadCommunicationVideo = createAsyncThunk(
  'selfDiscovery/uploadCommunicationVideo',
  async (
    params: {
      videoPath: string;
      userId: string;
      onProgress?: (pct: number) => void;
      /** If omitted, inferred from file extension (Vision Camera often outputs .mov on iOS) */
      videoMimeType?: string;
    },
    { rejectWithValue },
  ) => {
    try {
      logAiComm('upload start', {
        userIdTail: String(params.userId).slice(-6),
        authHost: (() => {
          try { return new URL(env.authBaseUrl).host; } catch { return env.authBaseUrl; }
        })(),
      });

      // Ensure the URI has the file:// prefix React Native requires
      const fileUri = params.videoPath.startsWith('file://')
        ? params.videoPath
        : `file://${params.videoPath}`;

      logAiComm('compress begin', { inUriTail: fileUri.slice(-56) });
      const compressed = await compressIntroVideoForUpload(fileUri, params.onProgress);
      const uploadUri = compressed.uri;
      logAiComm('compress end', {
        usedCompressor: compressed.compressed,
        sizeBefore: compressed.metaBefore?.size,
        sizeAfter: compressed.metaAfter?.size,
        outUriTail: uploadUri.slice(-56),
      });

      const ext = uploadUri.split('.').pop()?.toLowerCase().split('?')[0] ?? 'mp4';
      const mimeType =
        params.videoMimeType
        ?? (ext === 'mov' || ext === 'qt' ? 'video/quicktime'
          : ext === 'webm' ? 'video/webm'
          : ext === 'm4v' ? 'video/x-m4v'
          : 'video/mp4');

      /**
       * Multer S3 key is `${userId}_${file.originalname}.mp4` (see IBRIDGE BACKEND routes/api/mediaRecorder.js).
       * If originalname already ends in `.mp4`, the key becomes `...mp4.mp4`, FFmpeg/processing often fails,
       * and the controller returns "Processing will complete shortly" without updating DB AI fields.
       * Web sends `recorded-video.webm` — use the same basename so the final key matches the working web shape.
       */
      const fileName = 'recorded-video.webm';

      logAiComm('upload multipart', { ext, mimeType, fileName, uriTail: uploadUri.slice(-56) });
      logAiCommStrict('multipart body', {
        uploadUri,
        mimeType,
        fileName,
      });

      const formData = new FormData();
      formData.append('userId', String(params.userId));
      // React Native FormData accepts { uri, type, name } objects directly
      (formData as any).append('video', {
        uri: uploadUri,
        type: mimeType,
        name: fileName,
      });

      // Get the stored auth token
      const rawToken = await secureStorage.get(StorageKeys.IBRIDGE_TOKEN).catch(() => null);
      const cleanToken = rawToken ? rawToken.replace(/^Bearer\s+/i, '').trim() : null;

      // Use native fetch (NOT axios) — axios interferes with React Native's
      // FormData boundary generation, causing multipart parse failures on the server.
      // fetch() sets Content-Type: multipart/form-data; boundary=... automatically.
      const controller = new AbortController();
      // 5-minute timeout to cover full AI pipeline: FFmpeg → Whisper → LLM → TTS
      const timeoutId = setTimeout(() => controller.abort(), 300_000);

      let fetchResponse: Response;
      try {
        fetchResponse = await fetch(
          `${env.authBaseUrl}/api/videoUpload/uploadMediaRecorder`,
          {
            method: 'POST',
            headers: {
              ...(cleanToken ? { Authorization: `Bearer ${cleanToken}` } : {}),
              // NO Content-Type header — fetch sets multipart/form-data + boundary automatically
            },
            body: formData,
            signal: controller.signal,
          },
        );
      } finally {
        clearTimeout(timeoutId);
      }

      if (!fetchResponse.ok) {
        const errBody = await fetchResponse.json().catch(() => ({})) as Record<string, unknown>;
        const errMsg = (errBody?.message as string) || `Upload failed (${fetchResponse.status})`;
        logAiComm('upload HTTP error', { status: fetchResponse.status, errMsg });
        return rejectWithValue(errMsg);
      }

      const d = (await fetchResponse.json().catch(() => ({}))) as Record<string, unknown>;
      const fileObj = d.file as Record<string, unknown> | undefined;
      const msg = typeof d.message === 'string' ? d.message : '';
      const pipelineDeferred =
        msg.includes('Processing will complete shortly') ||
        msg.includes('complete shortly');
      logAiComm('upload JSON', {
        message: msg.slice(0, 120),
        pipelineDeferred,
        hasFile: !!fileObj,
        fileLocationTail: fileObj?.location ? String(fileObj.location).slice(-56) : null,
        fileMime: fileObj?.mimetype,
        fileSize: fileObj?.size,
      });
      if (fileObj?.location) {
        logAiCommStrict('upload response file.location', {
          location: String(fileObj.location),
          key: fileObj.key != null ? String(fileObj.key) : undefined,
          originalname: fileObj.originalname != null ? String(fileObj.originalname) : undefined,
        });
      }

      // Build initial result from upload response (backend usually returns { message, file } only)
      let result: AiCommunicationResult = {
        comunicationVideoURL:
          (fileObj?.location as string | undefined)
          ?? (d.comunicationVideoURL as string | undefined)
          ?? (d.videoURL as string | undefined)
          ?? null,
        aiFeedbackResponse: (d.aiFeedbackResponse as string | undefined) ?? null,
        aiCorrectedVersion: (d.aiCorrectedVersion as string | undefined) ?? null,
        aiTextToSpeechUrl: (d.aiTextToSpeechUrl as string | undefined) ?? null,
        performanceScore: (d.performanceScore as number | undefined) ?? null,
      };

      /**
       * Merge GET /getUserMatrixScore without letting a *stale* DB row (old video + old AI)
       * overwrite the *new* S3 URL from this upload response.
       *
       * Backend often returns 200 + file.location while DB still has the previous
       * comunicationVideoURL / aiFeedback until findOneAndUpdate runs — or forever
       * if the pipeline hit the "Processing will complete shortly" catch path.
       */
      const mergeFromDb = async (label: string) => {
        try {
          const fromDb = await fetchMatrixScorePayload(params.userId);
          const uploadUrl = result.comunicationVideoURL;
          const dbUrl = fromDb.comunicationVideoURL ?? null;
          const dbMatchesThisUpload =
            !uploadUrl ||
            !dbUrl ||
            sameIntroVideoUrl(uploadUrl, dbUrl);

          logAiComm(`mergeFromDb ${label}`, {
            dbMatchesThisUpload,
            uploadUrlTail: uploadUrl ? String(uploadUrl).slice(-48) : null,
            dbUrlTail: dbUrl ? String(dbUrl).slice(-48) : null,
            takeAiFromDb: dbMatchesThisUpload,
          });
          logAiCommStrict(`mergeFromDb ${label}`, {
            uploadUrlFull: uploadUrl ?? null,
            dbUrlFull: dbUrl ?? null,
          });

          result = {
            // Always prefer the URL returned for *this* multipart upload
            comunicationVideoURL: uploadUrl ?? dbUrl ?? null,
            // Only trust AI fields when DB row is for the same file as this upload
            aiFeedbackResponse: dbMatchesThisUpload
              ? (fromDb.aiFeedbackResponse ?? result.aiFeedbackResponse)
              : null,
            aiCorrectedVersion: dbMatchesThisUpload
              ? (fromDb.aiCorrectedVersion ?? result.aiCorrectedVersion)
              : null,
            aiTextToSpeechUrl: dbMatchesThisUpload
              ? (fromDb.aiTextToSpeechUrl ?? result.aiTextToSpeechUrl)
              : null,
            performanceScore: dbMatchesThisUpload
              ? (fromDb.performanceScore ?? result.performanceScore)
              : null,
          };
        } catch (err) {
          logAiComm(`mergeFromDb ${label} error`, { err: String(err) });
        }
      };

      await mergeFromDb('initial');

      // Poll until DB row matches this upload's URL and has AI text, or cap attempts
      const uploadedUrl = result.comunicationVideoURL;
      if (
        uploadedUrl &&
        (!result.aiFeedbackResponse || !result.aiCorrectedVersion)
      ) {
        logAiComm('poll start', {
          pipelineDeferred,
          hint: pipelineDeferred
            ? 'Server catch path — DB likely NOT updated; fix FFmpeg/pipeline for this mime on server.'
            : 'Waiting for DB to match upload URL + AI fields',
        });
        for (let attempt = 1; attempt <= 8; attempt += 1) {
          await new Promise<void>((resolve) => {
            setTimeout(() => resolve(), 2500);
          });
          await mergeFromDb(`poll#${attempt}`);
          if (result.aiFeedbackResponse || result.aiCorrectedVersion) {
            logAiComm('poll success', { attempt });
            break;
          }
        }
        if (!result.aiFeedbackResponse && !result.aiCorrectedVersion) {
          logAiComm('poll exhausted', {
            stillNoAi: true,
            videoTail: uploadedUrl ? String(uploadedUrl).slice(-48) : null,
          });
        }
      }

      logAiComm('upload thunk done', {
        videoTail: result.comunicationVideoURL ? String(result.comunicationVideoURL).slice(-48) : null,
        hasFeedback: !!result.aiFeedbackResponse,
        hasCorrected: !!result.aiCorrectedVersion,
      });

      return result as AiCommunicationResult;
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'AbortError') {
        return rejectWithValue('Upload timed out. Please check your connection and try again.');
      }
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const fetchAiCommunicationResult = createAsyncThunk(
  'selfDiscovery/fetchAiCommunicationResult',
  async (userId: string, { rejectWithValue }) => {
    try {
      logAiComm('fetchAiCommunicationResult start', { userIdTail: String(userId).slice(-6) });
      const res = await authHttp.get(`/api/UserAnswersAndScores/getUserMatrixScore/${userId}`);
      const top = res?.data as Record<string, unknown> | undefined;
      const d = (top?.data && typeof top.data === 'object' ? top.data : {}) as Record<string, unknown>;
      const payload = {
        comunicationVideoURL: d.comunicationVideoURL ?? null,
        aiFeedbackResponse: d.aiFeedbackResponse ?? null,
        aiCorrectedVersion: d.aiCorrectedVersion ?? null,
        aiTextToSpeechUrl: d.aiTextToSpeechUrl ?? null,
        performanceScore: d.performanceScore ?? null,
      } as AiCommunicationResult;
      logAiComm('fetchAiCommunicationResult ok', {
        status: top?.status,
        videoTail: payload.comunicationVideoURL ? String(payload.comunicationVideoURL).slice(-48) : null,
        hasFeedback: !!payload.aiFeedbackResponse,
        hasCorrected: !!payload.aiCorrectedVersion,
      });
      logAiCommStrict('fetchAiCommunicationResult payload', {
        comunicationVideoURL: payload.comunicationVideoURL ?? null,
        feedbackPreview: payload.aiFeedbackResponse
          ? String(payload.aiFeedbackResponse).slice(0, 120)
          : null,
      });
      return payload;
    } catch (e) {
      logAiComm('fetchAiCommunicationResult error', { message: parseAxiosError(e).message });
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const selfDiscoverySlice = createSlice({
  name: 'selfDiscovery',
  initialState,
  reducers: {
    clearRiasecError: (state) => { state.riasecError = null; },
    clearAiError: (state) => { state.aiError = null; },
    setAiUploadProgress: (state, action: { payload: number }) => {
      state.aiUploadProgress = action.payload;
    },
    resetAiResult: (state) => {
      state.aiResult = null;
      state.pendingIntroVideoUrl = null;
      state.aiUploadProgress = 0;
      state.aiError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchRiasecQuestions
      .addCase(fetchRiasecQuestions.pending,    (s) => { s.riasecQuestionsLoading = true; s.riasecError = null; })
      .addCase(fetchRiasecQuestions.fulfilled,  (s, a) => { s.riasecQuestionsLoading = false; s.riasecQuestions = a.payload; })
      .addCase(fetchRiasecQuestions.rejected,   (s, a) => { s.riasecQuestionsLoading = false; s.riasecError = a.payload as string; })

      // fetchRiasecResult
      .addCase(fetchRiasecResult.pending,    (s) => { s.riasecResultLoading = true; s.riasecError = null; })
      .addCase(fetchRiasecResult.fulfilled,  (s, a) => { s.riasecResultLoading = false; s.riasecResult = a.payload; })
      .addCase(fetchRiasecResult.rejected,   (s, a) => { s.riasecResultLoading = false; s.riasecError = a.payload as string; })

      // saveRiasecResult
      .addCase(saveRiasecResult.pending,    (s) => { s.riasecSaving = true; s.riasecError = null; })
      .addCase(saveRiasecResult.fulfilled,  (s, a) => { s.riasecSaving = false; s.riasecResult = a.payload; })
      .addCase(saveRiasecResult.rejected,   (s, a) => { s.riasecSaving = false; s.riasecError = a.payload as string; })

      // uploadCommunicationVideo
      .addCase(uploadCommunicationVideo.pending, (s) => {
        s.aiUploading = true;
        s.aiError = null;
        s.aiUploadProgress = 0;
      })
      .addCase(uploadCommunicationVideo.fulfilled, (s, a) => {
        s.aiUploading = false;
        s.aiResult = a.payload;
        s.aiUploadProgress = 100;
        const url = a.payload?.comunicationVideoURL ?? null;
        s.pendingIntroVideoUrl = url && String(url).length > 0 ? String(url) : null;
      })
      .addCase(uploadCommunicationVideo.rejected, (s, a) => {
        s.aiUploading = false;
        s.aiError = a.payload as string;
      })

      // fetchAiCommunicationResult — never replace a fresh mobile upload URL with stale GET (e.g. old web recording)
      .addCase(fetchAiCommunicationResult.pending, (s) => {
        s.aiLoading = true;
        s.aiError = null;
      })
      .addCase(fetchAiCommunicationResult.fulfilled, (s, a) => {
        s.aiLoading = false;
        const p = a.payload;
        const pending = s.pendingIntroVideoUrl;

        if (pending) {
          logAiCommStrict('reducer fetch fulfilled pending branch', {
            pending,
            getUrl: p.comunicationVideoURL ?? null,
            pendingMatchesGet: sameIntroVideoUrl(p.comunicationVideoURL, pending) ? 'true' : 'false',
          });
          if (sameIntroVideoUrl(p.comunicationVideoURL, pending)) {
            s.aiResult = p;
            s.pendingIntroVideoUrl = null;
            logAiComm('reducer fetch fulfilled', { branch: 'pending_cleared_db_matches' });
            return;
          }
          // Stale GET (URL still old) — but do not wipe a *newer* upload result already in state
          // (late in-flight fetch after successful upload used to null out AI here).
          const cur = s.aiResult;
          if (
            cur &&
            sameIntroVideoUrl(cur.comunicationVideoURL, pending) &&
            (cur.aiFeedbackResponse || cur.aiCorrectedVersion)
          ) {
            logAiComm('reducer fetch fulfilled', {
              branch: 'keep_existing_ai_stale_get_ignored',
              getUrlTail: p.comunicationVideoURL ? String(p.comunicationVideoURL).slice(-40) : null,
            });
            return;
          }
          // API row still points at an older file (e.g. web .webm) — keep the new S3 URL in UI
          s.aiResult = {
            comunicationVideoURL: pending,
            aiFeedbackResponse: null,
            aiCorrectedVersion: null,
            aiTextToSpeechUrl: null,
            performanceScore: null,
          };
          logAiComm('reducer fetch fulfilled', { branch: 'pending_keep_new_url_null_ai' });
          return;
        }

        s.aiResult = p;
        logAiComm('reducer fetch fulfilled', { branch: 'no_pending_apply_get' });
        logAiCommStrict('reducer no_pending final aiResult video', {
          comunicationVideoURL: p.comunicationVideoURL ?? null,
        });
      })
      .addCase(fetchAiCommunicationResult.rejected, (s, a) => {
        s.aiLoading = false;
        s.aiError = a.payload as string;
      });
  },
});

export const { clearRiasecError, clearAiError, setAiUploadProgress, resetAiResult } =
  selfDiscoverySlice.actions;

export default selfDiscoverySlice.reducer;
