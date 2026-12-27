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
let refreshing;
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && original && !original._retry &&
        !/^\/api\/auth\/(login|register|logout|refresh)/.test(original.url) && typeof window !== 'undefined') {
      original._retry = true;
      try {
        const current = localStorage.getItem('accessToken');
        const stale = current && original.headers.Authorization !== 'Bearer ' + current;
        refreshing ||= stale ? null : axios.post(API_URL + '/api/auth/refresh', {}, { withCredentials: true })
          .then(({ data }) => {
            localStorage.setItem('accessToken', data.data.accessToken);
            return data.data.accessToken;
          }).finally(() => { refreshing = null; });
        const newToken = stale ? current : await refreshing;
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
  editable: id => api.get(`/api/posts/id/${id}`),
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

// ─── Media ──────────────────────────────────────────
// ─── Media ──────────────────────────────────────────
export const mediaApi = {
  // Single file upload with optional folder and quality
  upload: (file, folder = 'covers', quality = 80) => {
    const formData = new FormData();
    formData.append('file', file); // ✅ Must be 'file' (matches Postman)
    formData.append('folder', folder);
    formData.append('quality', quality.toString());
    
    return api.post('/api/media/upload', formData, {
      headers: { 
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30000,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });
  },
  
  // Upload multiple files
  uploadMultiple: (files, folder = 'covers', quality = 80) => {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });
    formData.append('folder', folder);
    formData.append('quality', quality.toString());
    
    return api.post('/api/media/upload-multiple', formData, {
      headers: { 
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30000,
    });
  },
  
  // Delete file
  delete: (key) => api.delete('/api/media', { data: { key } }),
  
  // Get presigned URL for upload
  getPresign: (filename, contentType, folder = 'covers') => 
    api.get('/api/media/presign', { params: { filename, contentType, folder } }),
};

export default api;
