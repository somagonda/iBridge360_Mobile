import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import programsReducer from '../features/programs/programsSlice';
import capabilityReducer from '../features/capability/capabilitySlice';
import capabilityUploadReducer from '../features/capability/uploadSlice';
import interviewReducer from '../features/interview/interviewSlice';
import profileReducer from '../features/profile/profileSlice';
import coursesReducer from '../features/courses/courseSlice';
import notesReducer from '../features/notes/notesSlice';
import selfDiscoveryReducer from '../features/selfDiscovery/selfDiscoverySlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    programs: programsReducer,
    courses: coursesReducer,
    notes: notesReducer,
    capability: capabilityReducer,
    capabilityUpload: capabilityUploadReducer,
    interview: interviewReducer,
    profile: profileReducer,
    selfDiscovery: selfDiscoveryReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
