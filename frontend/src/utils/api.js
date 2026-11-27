import axios from 'axios';

// All requests go to API Gateway — single entry point
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // sends httpOnly refresh token cookie
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto refresh token on 401
// Auto refresh token on 401
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;

    // Never try to refresh for these routes
    const skipRoutes = [
      '/api/auth/refresh',
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/me',
    ];
    const shouldSkip = skipRoutes.some(route => original?.url?.includes(route));

    if (err.response?.status === 401 && !original._retry && !shouldSkip) {
      original._retry = true;
      try {
        const { data } = await axios.post(
          `${API_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const newToken = data.data.accessToken;
        localStorage.setItem('accessToken', newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        localStorage.removeItem('accessToken');
        if (typeof window !== 'undefined') window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

// ─── Auth ───────────────────────────────────────────
export const authApi = {
  register: (data) => api.post('/api/auth/register', data),
  login:    (data) => api.post('/api/auth/login', data),
  logout:   ()     => api.post('/api/auth/logout'),
  me:       ()     => api.get('/api/auth/me'),
};

// ─── Posts ──────────────────────────────────────────
export const postsApi = {
  list:    (params) => api.get('/api/posts', { params }),
  get:     (slug)   => api.get(`/api/posts/${slug}`),
  my:      (params) => api.get('/api/posts/my', { params }),
  create:  (data)   => api.post('/api/posts', data),
  update:  (id, data) => api.patch(`/api/posts/${id}`, data),
  publish: (id)     => api.patch(`/api/posts/${id}/publish`),
  delete:  (id)     => api.delete(`/api/posts/${id}`),
};

// ─── Tags ───────────────────────────────────────────
export const tagsApi = {
  list:       ()    => api.get('/api/tags'),
  postsByTag: (tag) => api.get(`/api/tags/${tag}/posts`),
};

// ─── Comments ───────────────────────────────────────
export const commentsApi = {
  get:    (postId) => api.get(`/api/comments/${postId}`),
  create: (data)   => api.post('/api/comments', data),
  update: (id, data) => api.patch(`/api/comments/${id}`, data),
  delete: (id)     => api.delete(`/api/comments/${id}`),
  like:   (id)     => api.post(`/api/comments/${id}/like`),
};

// ─── Search ─────────────────────────────────────────
export const searchApi = {
  search: (params) => api.get('/api/search', { params }),
};



export default api;
