// Empty string means "same origin as the page" — correct when the backend
// serves the built frontend itself (production / Render). Set VITE_API_URL
// only when the frontend is served from a different origin than the API,
// e.g. local split dev mode (frontend on :5173, backend on :4000).
const BASE_URL = import.meta.env.VITE_API_URL || "";

// Printed once on load so anyone can open the browser console and see
// exactly what the app resolved this to, without needing to inspect
// individual network requests.
console.log(
  `[choultry] API base URL resolved to: ${BASE_URL === "" ? "(same origin as this page)" : BASE_URL}`
);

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

// Exposed so the UI can show exactly what URL a request will hit, and so a
// "test connection" button can report something more useful than the
// browser's generic "Failed to fetch".
export function resolveUrl(path) {
  return `${BASE_URL}${path}`;
}

async function request(path, { method = "GET", body } = {}) {
  const token = getToken();
  const url = resolveUrl(path);

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    // fetch() throws a bare "Failed to fetch" TypeError with no further
    // detail for anything at the network level (DNS, connection refused,
    // CORS, mixed content). Wrap it with the one piece of information that
    // actually narrows it down: the exact URL that failed.
    const err = new Error(
      `Could not reach the server at ${url} — the request never got a response. ` +
        `This usually means the backend isn't running, the URL is wrong, or it's blocked by CORS/mixed content. ` +
        `(Original: ${networkErr.message})`
    );
    err.isNetworkError = true;
    err.attemptedUrl = url;
    throw err;
  }

  if (res.status === 204) return null;

  let data = {};
  try {
    data = await res.json();
  } catch {
    // no JSON body
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status}) at ${url}`);
    err.status = res.status;
    err.attemptedUrl = url;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request("/api/health"),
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
