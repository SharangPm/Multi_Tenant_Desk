import axios from 'axios';
import { setUser, store } from '../redux/store';
const configuredApiURL = import.meta.env.VITE_API_URL?.trim();
const apiBaseURL =
  configuredApiURL ||
  (import.meta.env.DEV ? 'http://localhost:4000/api' : undefined);
const configurationError = (message) => {
  const error = new Error(message);
  error.invalidResponse = true;
  return error;
};

export const api = axios.create({
  baseURL: apiBaseURL,
});
api.interceptors.request.use((config) => {
  if (import.meta.env.PROD) {
    let apiURL;
    try {
      apiURL = new URL(config.baseURL);
    } catch {
      throw configurationError(
        'Set VITE_API_URL to the deployed backend URL ending in /api',
      );
    }
    const apiPath = apiURL.pathname.replace(/\/+$/, '');
    if (
      apiURL.protocol !== 'https:' ||
      apiURL.origin === window.location.origin ||
      apiPath !== '/api' ||
      apiURL.username ||
      apiURL.password
    ) {
      throw configurationError(
        'VITE_API_URL must be the separate HTTPS backend origin ending in /api',
      );
    }
  }
  const t = localStorage.getItem('accessToken');
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      store.dispatch(setUser(null));
    }
    return Promise.reject(e);
  },
);
