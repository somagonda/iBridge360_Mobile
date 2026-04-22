import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { ilearnHttp } from '../../services/http/clients';
import { parseAxiosError } from '../../utils/error/parseAxiosError';

export type Note = {
  _id: string;
  noteText: string;
  videoTimestamp: number;
  createdAt: string;
  videoId?: string;
  courseId?: string;
  programId?: string;
};

type NotesState = {
  notesByVideo: Record<string, Note[]>;
  fetchStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  addStatus: 'idle' | 'loading' | 'failed';
  error: string | null;
};

const initialState: NotesState = {
  notesByVideo: {},
  fetchStatus: 'idle',
  addStatus: 'idle',
  error: null,
};

/** GET /notes?userId=&videoId= */
export const fetchNotes = createAsyncThunk(
  'notes/fetchNotes',
  async (params: { userId: string; videoId: string }, { rejectWithValue }) => {
    try {
      const res = await ilearnHttp.get('/notes', {
        params: { userId: params.userId, videoId: params.videoId },
      });
      return { videoId: params.videoId, notes: (res.data?.data ?? []) as Note[] };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/** POST /notes */
export const addNote = createAsyncThunk(
  'notes/addNote',
  async (
    payload: {
      userId: string;
      videoId: string;
      courseId: string;
      programId: string;
      noteText: string;
      videoTimestamp: number;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await ilearnHttp.post('/notes', {
        userId: payload.userId,
        videoId: payload.videoId,
        courseId: payload.courseId,
        programId: payload.programId,
        noteText: payload.noteText,
        videoTimestamp: payload.videoTimestamp ?? 0,
      });
      return { videoId: payload.videoId, note: res.data?.data as Note };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

/** DELETE /notes/:noteId?userId= */
export const deleteNote = createAsyncThunk(
  'notes/deleteNote',
  async (
    params: { noteId: string; userId: string; videoId: string },
    { rejectWithValue },
  ) => {
    try {
      await ilearnHttp.delete(`/notes/${params.noteId}`, {
        params: { userId: params.userId },
      });
      return { noteId: params.noteId, videoId: params.videoId };
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

const notesSlice = createSlice({
  name: 'notes',
  initialState,
  reducers: {
    clearNotes(state) {
      state.notesByVideo = {};
      state.fetchStatus = 'idle';
      state.addStatus = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotes.pending, (state) => {
        state.fetchStatus = 'loading';
        state.error = null;
      })
      .addCase(fetchNotes.fulfilled, (state, action) => {
        state.fetchStatus = 'succeeded';
        state.notesByVideo[action.payload.videoId] = action.payload.notes;
      })
      .addCase(fetchNotes.rejected, (state, action) => {
        state.fetchStatus = 'failed';
        state.error = action.payload as string;
      })
      .addCase(addNote.pending, (state) => {
        state.addStatus = 'loading';
      })
      .addCase(addNote.fulfilled, (state, action) => {
        state.addStatus = 'idle';
        const existing = state.notesByVideo[action.payload.videoId] || [];
        // Prepend new note (newest first) — same as web
        state.notesByVideo[action.payload.videoId] = [action.payload.note, ...existing];
      })
      .addCase(addNote.rejected, (state, action) => {
        state.addStatus = 'failed';
        state.error = action.payload as string;
      })
      .addCase(deleteNote.fulfilled, (state, action) => {
        const list = state.notesByVideo[action.payload.videoId] || [];
        state.notesByVideo[action.payload.videoId] = list.filter(
          (n) => n._id !== action.payload.noteId,
        );
      });
  },
});

export const { clearNotes } = notesSlice.actions;
export default notesSlice.reducer;
