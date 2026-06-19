// Thin fetch wrapper. Base URL defaults to "/api" (proxied in dev, served by
// nginx in Docker). Override with VITE_API_BASE at build time if needed.
const BASE = import.meta.env.VITE_API_BASE || "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body.detail || res.statusText || "Request failed";
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return body;
}

export const api = {
  // products
  listProducts: () => request("/products"),
  createProduct: (data) =>
    request("/products", { method: "POST", body: JSON.stringify(data) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: "DELETE" }),

  // customers
  listCustomers: () => request("/customers"),
  createCustomer: (data) =>
    request("/customers", { method: "POST", body: JSON.stringify(data) }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: "DELETE" }),

  // orders
  listOrders: () => request("/orders"),
  createOrder: (data) =>
    request("/orders", { method: "POST", body: JSON.stringify(data) }),
};
