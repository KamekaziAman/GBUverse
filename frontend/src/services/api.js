import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }
  if (url.startsWith('/')) {
    return `${API_ORIGIN}${url}`;
  }
  return url;
}

export function getAuthToken() {
  return localStorage.getItem('gbu_token') || localStorage.getItem('gbu_social_token') || '';
}

export function getWebSocketUrl(token) {
  const wsBase = API_ORIGIN.replace(/^http/i, 'ws');
  return `${wsBase}/ws/messaging/?token=${encodeURIComponent(token || '')}`;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token if present
api.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token expiry / invalidation
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      if (error.config?.url?.includes('/auth/me/')) {
        localStorage.removeItem('gbu_token');
        localStorage.removeItem('gbu_social_token');
        localStorage.removeItem('gbu_social_user');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
