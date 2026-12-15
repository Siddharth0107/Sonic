export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api`;

export function mediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

const getToken = () => localStorage.getItem('sonic_token');

async function request(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem('sonic_token');
      window.dispatchEvent(new Event('sonic:unauthorized'));
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  auth: {
    register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    guest: () => request('/auth/guest', { method: 'POST' }),
    google: (payload) =>
      request('/auth/google', {
        method: 'POST',
        body: JSON.stringify(typeof payload === 'string' ? { credential: payload } : payload),
      }),
    config: () => request('/auth/config'),
    me: () => request('/auth/me'),
    updateProfile: (payload) =>
      request('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
    updatePassword: (payload) =>
      request('/auth/password', { method: 'PATCH', body: JSON.stringify(payload) }),
  },
  tracks: {
    list: (params = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
      ).toString();
      return request(`/tracks${qs ? `?${qs}` : ''}`);
    },
    liked: () => request('/tracks/liked'),
    upload: (formData) => request('/tracks/upload', { method: 'POST', body: formData }),
    update: (id, formData) => request(`/tracks/${id}`, { method: 'PATCH', body: formData }),
    toggleLike: (id) => request(`/tracks/${id}/like`, { method: 'POST' }),
    recordPlay: (id) => request(`/tracks/${id}/play`, { method: 'POST' }),
    remove: (id) => request(`/tracks/${id}`, { method: 'DELETE' }),
  },
  playlists: {
    list: () => request('/playlists'),
    get: (id) => request(`/playlists/${id}`),
    create: (payload) =>
      request('/playlists', {
        method: 'POST',
        body: payload instanceof FormData ? payload : JSON.stringify(payload),
      }),
    update: (id, payload) =>
      request(`/playlists/${id}`, {
        method: 'PATCH',
        body: payload instanceof FormData ? payload : JSON.stringify(payload),
      }),
    remove: (id) => request(`/playlists/${id}`, { method: 'DELETE' }),
    addTrack: (playlistId, trackId) =>
      request(`/playlists/${playlistId}/tracks`, {
        method: 'POST',
        body: JSON.stringify({ trackId }),
      }),
    removeTrack: (playlistId, trackId) =>
      request(`/playlists/${playlistId}/tracks/${trackId}`, { method: 'DELETE' }),
  },
};

