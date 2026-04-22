import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { capabilityHttp } from '../../services/http/clients';
import { parseAxiosError } from '../../utils/error/parseAxiosError';

type UploadState = {
  audioUrl: string | null;
  videoUrl: string | null;
  fileUrl: string | null;
  loading: boolean;
  error: string | null;
};

const initialState: UploadState = {
  audioUrl: null,
  videoUrl: null,
  fileUrl: null,
  loading: false,
  error: null,
};

async function postUpload(path: string, file: { uri: string; type: string; name: string }) {
  const form = new FormData();
  form.append('file', file as unknown as Blob);
  const res = await capabilityHttp.post(path, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const fileInfo = (res?.data?.fileInfo ?? {}) as Record<string, unknown>;
  return String(fileInfo.link ?? '');
}

export const uploadAudio = createAsyncThunk(
  'capabilityUpload/uploadAudio',
  async (file: { uri: string; type: string; name: string }, { rejectWithValue }) => {
    try {
      return await postUpload('/uploadFile/audioUpload', file);
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const uploadVideo = createAsyncThunk(
  'capabilityUpload/uploadVideo',
  async (file: { uri: string; type: string; name: string }, { rejectWithValue }) => {
    try {
      return await postUpload('/uploadFile/videoUpload', file);
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

export const uploadFile = createAsyncThunk(
  'capabilityUpload/uploadFile',
  async (file: { uri: string; type: string; name: string }, { rejectWithValue }) => {
    try {
      return await postUpload('/uploadFile/fileUpload', file);
    } catch (e) {
      return rejectWithValue(parseAxiosError(e).message);
    }
  },
);

const uploadSlice = createSlice({
  name: 'capabilityUpload',
  initialState,
  reducers: {
    clearUploadState(state) {
      state.audioUrl = null;
      state.videoUrl = null;
      state.fileUrl = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(uploadAudio.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(uploadAudio.fulfilled, (state, action) => {
        state.loading = false;
        state.audioUrl = action.payload;
      })
      .addCase(uploadAudio.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Audio upload failed';
      })
      .addCase(uploadVideo.fulfilled, (state, action) => {
        state.videoUrl = action.payload;
      })
      .addCase(uploadFile.fulfilled, (state, action) => {
        state.fileUrl = action.payload;
      });
  },
});

export const { clearUploadState } = uploadSlice.actions;
export default uploadSlice.reducer;
