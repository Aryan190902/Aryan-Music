import axios from 'axios';

const apiUrl = import.meta.env.VITE_API_URL ?? import.meta.env.REACT_APP_API_URL ?? '';

const api = axios.create({ baseURL: apiUrl });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// The login token lasts an hour. When the server rejects it, sign the user out
// so the page asks them to log in again instead of showing empty data.
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && localStorage.getItem('token')) {
    window.dispatchEvent(new Event('auth:expired'));
  }
  return Promise.reject(error);
});

export default api;
