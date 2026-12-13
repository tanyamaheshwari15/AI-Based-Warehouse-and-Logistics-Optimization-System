export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const AUTH_TOKEN_KEY = "supplychainiq-auth-token";
export const AUTH_USER_KEY = "supplychainiq-auth-user";

export class ApiRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  let payload = null;
  const responseText = await response.text();
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new ApiRequestError("The server returned an invalid response.", response.status);
    }
  }
  if (!response.ok) {
    throw new ApiRequestError(payload?.message || `Request failed (${response.status}).`, response.status);
  }
  return payload;
}

export const api = {
  auth: {
    register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
    login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
    me: () => request("/auth/me"),
  },
  warehouses: {
    list: () => request("/warehouses"),
    get: (id) => request(`/warehouses/${encodeURIComponent(id)}`),
    create: (payload) => request("/warehouses", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/warehouses/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
    remove: (id, payload) => request(`/warehouses/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify(payload) }),
  },
  inventory: {
    catalog: () => request("/inventory/catalog"),
    list: (params = "") => request(`/inventory${params}`),
    get: (id) => request(`/inventory/${encodeURIComponent(id)}`),
    create: (payload) => request("/inventory", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/inventory/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
    verify: (payload) => request("/inventory/verify", { method: "POST", body: JSON.stringify(payload) }),
  },
  orders: {
    list: () => request("/orders"),
    get: (id) => request(`/orders/${encodeURIComponent(id)}`),
    create: (payload) => request("/orders", { method: "POST", body: JSON.stringify(payload) }),
    tracking: (id) => request(`/orders/${encodeURIComponent(id)}/tracking`),
    updateStatus: (id, payload) => request(`/orders/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify(payload) }),
  },
  issues: {
    list: () => request("/issues"),
    create: (payload) => request("/issues", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/issues/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
  },
  audit: {
    list: () => request("/audit"),
    verify: () => request("/audit/verify"),
  },
  users: {
    list: () => request("/users"),
    create: (payload) => request("/users", { method: "POST", body: JSON.stringify(payload) }),
    createAdmin: (payload) => request("/users/admins", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/users/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
  },
  roads: {
    list: () => request("/roads"),
    create: (payload) => request("/roads", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/roads/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
    remove: (id, payload) => request(`/roads/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify(payload) }),
  },
};
