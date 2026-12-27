const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (res.status === 204) {
    return null;
  }

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    data = { detail: text };
  }

  if (!res.ok) {
    const err = new Error(
      (data && (data.detail || extractFirstError(data))) || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function extractFirstError(data) {
  if (!data || typeof data !== 'object') return '';
  for (const key of Object.keys(data)) {
    const val = data[key];
    if (Array.isArray(val) && val.length > 0) return String(val[0]);
    if (typeof val === 'string') return val;
  }
  return '';
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, v);
    }
  });
  const q = sp.toString();
  return q ? `?${q}` : '';
}

export const api = {
  health: () => request('/health/'),
  dashboard: (date) => request(`/dashboard/${buildQuery({ date })}`),

  // Expenses
  getExpenses: (params) => request(`/expenses/${buildQuery(params)}`),
  createExpense: (body) => request('/expenses/', { method: 'POST', body: JSON.stringify(body) }),
  updateExpense: (id, body) =>
    request(`/expenses/${id}/`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteExpense: (id) => request(`/expenses/${id}/`, { method: 'DELETE' }),

  // Sales
  getSales: (params) => request(`/sales/${buildQuery(params)}`),
  getSaleByDate: (date) => request(`/sales/by-date/${buildQuery({ date })}`),
  createSale: (body) => request('/sales/', { method: 'POST', body: JSON.stringify(body) }),
  updateSale: (id, body) =>
    request(`/sales/${id}/`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteSale: (id) => request(`/sales/${id}/`, { method: 'DELETE' }),

  // Workers
  getWorkers: (includeInactive = true) =>
    request(`/workers/${buildQuery({ include_inactive: includeInactive ? 'true' : 'false' })}`),
  createWorker: (body) => request('/workers/', { method: 'POST', body: JSON.stringify(body) }),
  updateWorker: (id, body) =>
    request(`/workers/${id}/`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteWorker: (id) => request(`/workers/${id}/`, { method: 'DELETE' }),
  toggleWorkerActive: (id) => request(`/workers/${id}/toggle-active/`, { method: 'POST' }),

  // Wages
  getWages: (params) => request(`/wages/${buildQuery(params)}`),
  createWage: (body) => request('/wages/', { method: 'POST', body: JSON.stringify(body) }),
  updateWage: (id, body) =>
    request(`/wages/${id}/`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteWage: (id) => request(`/wages/${id}/`, { method: 'DELETE' }),

  // Reports
  getDailyReport: (params) => request(`/reports/daily/${buildQuery(params)}`),
  getWeeklyReport: (date) => request(`/reports/weekly/${buildQuery({ date })}`),
  getMonthlyReport: (year, month) => request(`/reports/monthly/${buildQuery({ year, month })}`),

  // Settings
  getSettings: () => request('/settings/'),
  updateSettings: (body) => request('/settings/', { method: 'PATCH', body: JSON.stringify(body) }),

  // Backup URLs
  backupUrls: {
    sqlite: `${API_BASE}/backup/sqlite/`,
    json: `${API_BASE}/backup/json/`,
    csvExpenses: `${API_BASE}/backup/csv/?type=expenses`,
    csvSales: `${API_BASE}/backup/csv/?type=sales`,
    csvWages: `${API_BASE}/backup/csv/?type=wages`,
  },
};
