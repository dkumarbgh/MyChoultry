const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

const TOKEN_KEY = "choultry_token";
const USER_KEY = "choultry_user";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, { method = "GET", body } = {}) {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  let data = {};
  try {
    data = await res.json();
  } catch {
    // no JSON body
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  login: (phone, password) => request("/api/auth/login", { method: "POST", body: { phone, password } }),
  me: () => request("/api/auth/me"),

  getHalls: () => request("/api/halls"),
  createHall: (data) => request("/api/halls", { method: "POST", body: data }),
  deleteHall: (id) => request(`/api/halls/${id}`, { method: "DELETE" }),

  getBookings: () => request("/api/bookings"),
  createBooking: (data) => request("/api/bookings", { method: "POST", body: data }),
  updateBooking: (id, data) => request(`/api/bookings/${id}`, { method: "PUT", body: data }),
  recordPayment: (id, amount) => request(`/api/bookings/${id}/payments`, { method: "POST", body: { amount } }),

  getUsers: () => request("/api/users"),
  createUser: (data) => request("/api/users", { method: "POST", body: data }),
  updateUserHalls: (id, hallIds) => request(`/api/users/${id}/halls`, { method: "PUT", body: { hallIds } }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: "DELETE" }),
  resetUserPassword: (id, newPassword) => request(`/api/users/${id}/password`, { method: "PUT", body: { newPassword } }),

  changeOwnPassword: (currentPassword, newPassword) =>
    request("/api/auth/password", { method: "PUT", body: { currentPassword, newPassword } }),

  getAuditLog: () => request("/api/audit-log"),

  getReport: (from, to) => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const qs = params.toString();
    return request(`/api/reports${qs ? `?${qs}` : ""}`);
  },
};
