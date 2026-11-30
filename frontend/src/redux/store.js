import { configureStore, createSlice } from '@reduxjs/toolkit';
function readStoredUser() {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    return user && typeof user === 'object' && typeof user.role === 'string'
      ? user
      : null;
  } catch {
    localStorage.removeItem('user');
    return null;
  }
}
const session = createSlice({
  name: 'session',
  initialState: { user: readStoredUser() },
  reducers: {
    setUser: (s, a) => {
      const user =
        a.payload && typeof a.payload === 'object' &&
        typeof a.payload.role === 'string'
          ? a.payload
          : null;
      s.user = user;
      if (user) localStorage.setItem('user', JSON.stringify(user));
      else localStorage.removeItem('user');
    },
  },
});
export const { setUser } = session.actions;
export const store = configureStore({ reducer: { session: session.reducer } });
