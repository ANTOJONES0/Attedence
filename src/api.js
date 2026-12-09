const TOKEN_KEY = 'sunday_shepherd_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

async function request(url, options = {}) {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export const api = {
  getHealth: async () => {
    const res = await fetch('/api/health');
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, ...data };
  },
  initDb: (seedSample = false) =>
    request('/api/db/init', {
      method: 'POST',
      body: JSON.stringify({ seedSample }),
    }),
  configureDb: (payload) =>
    request('/api/db/configure', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: async (username, password) => {
    const data = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(data.token);
    return data;
  },
  me: () => request('/api/auth/me'),
  logout: () => setAuthToken(''),
  listTeachers: () => request('/api/teachers'),
  createTeacher: (payload) =>
    request('/api/teachers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTeacher: (id, payload) =>
    request(`/api/teachers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listClasses: () => request('/api/classes'),
  createClass: (payload) =>
    request('/api/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateClass: (id, payload) =>
    request(`/api/classes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listStudents: (classId, includeInactive = false) =>
    request(
      `/api/students?${new URLSearchParams({
        ...(classId ? { classId: String(classId) } : {}),
        includeInactive: String(includeInactive),
      })}`
    ),
  createStudent: (payload) =>
    request('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStudent: (id, payload) =>
    request(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteStudent: (id) =>
    request(`/api/students/${id}`, {
      method: 'DELETE',
    }),
  getSundaySheet: (classId, date) =>
    request(`/api/sundays/sheet?classId=${encodeURIComponent(classId)}&date=${encodeURIComponent(date)}`),
  saveSundaySheet: (payload) =>
    request('/api/sundays/sheet', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getSundayHistory: (classId, limit = 30) =>
    request(`/api/sundays/history?classId=${encodeURIComponent(classId)}&limit=${limit}`),
  getStudentReports: (classId, from = '', to = '') => {
    const params = new URLSearchParams({ classId: String(classId) });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return request(`/api/reports/students?${params.toString()}`);
  },
};
