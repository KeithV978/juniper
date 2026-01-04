import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import offerReducer from './slices/offerSlice';
import notificationReducer from './slices/notificationSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    offers: offerReducer,
    notifications: notificationReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
