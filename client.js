const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('campusflow_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('campusflow_token', token);
  } else {
    localStorage.removeItem('campusflow_token');
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login')) {
      setToken(null);
      window.dispatchEvent(new Event('campusflow:unauthorized'));
    }
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  // Auth
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),

  // Dashboard & Monitoring
  getDashboardOverview: () => request('/dashboard/overview'),
  getAgentsStatus: () => request('/agents/status'),
  getActivity: (limit = 30) => request(`/activity?limit=${limit}`),
  resetSeed: () => request('/seed/reset', { method: 'POST' }),

  // Faculty CRUD
  getFaculty: () => request('/faculty'),
  createFaculty: (payload) => request('/faculty', { method: 'POST', body: JSON.stringify(payload) }),
  updateFaculty: (id, payload) => request(`/faculty/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteFaculty: (id) => request(`/faculty/${id}`, { method: 'DELETE' }),

  // Subjects CRUD
  getSubjects: () => request('/subjects'),
  createSubject: (payload) => request('/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubject: (id, payload) => request(`/subjects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSubject: (id) => request(`/subjects/${id}`, { method: 'DELETE' }),

  // Classrooms CRUD
  getClassrooms: () => request('/classrooms'),
  createClassroom: (payload) => request('/classrooms', { method: 'POST', body: JSON.stringify(payload) }),
  updateClassroom: (id, payload) => request(`/classrooms/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteClassroom: (id) => request(`/classrooms/${id}`, { method: 'DELETE' }),

  // Student Groups CRUD
  getGroups: () => request('/groups'),
  createGroup: (payload) => request('/groups', { method: 'POST', body: JSON.stringify(payload) }),
  updateGroup: (id, payload) => request(`/groups/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteGroup: (id) => request(`/groups/${id}`, { method: 'DELETE' }),

  // Timetables & Agents
  analyzeRequirements: () => request('/timetables/analyze', { method: 'POST' }),
  generateTimetable: (payload) =>
    request('/timetables/generate', { method: 'POST', body: JSON.stringify(payload || {}) }),
  getTimetables: () => request('/timetables'),
  getTimetable: (id) => request(`/timetables/${id}`),
  detectConflicts: (id) => request(`/timetables/${id}/detect-conflicts`, { method: 'POST' }),
  resolveConflicts: (id) => request(`/timetables/${id}/resolve-conflicts`, { method: 'POST' }),
  applyResolution: (id) => request(`/timetables/${id}/apply-resolution`, { method: 'POST' }),
  approveTimetable: (id) => request(`/timetables/${id}/approve`, { method: 'POST' }),
  updateSession: (timetableId, sessionId, payload) =>
    request(`/timetables/${timetableId}/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteSession: (timetableId, sessionId) =>
    request(`/timetables/${timetableId}/sessions/${sessionId}`, { method: 'DELETE' }),
  deleteTimetable: (id) => request(`/timetables/${id}`, { method: 'DELETE' }),
};
