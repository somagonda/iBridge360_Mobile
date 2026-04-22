import { createSlice } from '@reduxjs/toolkit';

type ProfileState = {
  firstName: string;
  lastName: string;
  email: string;
};

const initialState: ProfileState = {
  firstName: 'Learner',
  lastName: 'User',
  email: 'learner@example.com',
};

const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {},
});

export default profileSlice.reducer;
