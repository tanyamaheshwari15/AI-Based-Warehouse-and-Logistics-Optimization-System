const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    throw new Error(`API request failed (${response.status})`);
  }
  return response.json();
}

export const api = {
  warehouses: {
    list: () => request("/warehouses"),
    create: (payload) => request("/warehouses", { method: "POST", body: JSON.stringify(payload) }),
  },
  inventory: {
    list: (params = "") => request(`/inventory${params}`),
    verify: (payload) => request("/inventory/verify", { method: "POST", body: JSON.stringify(payload) }),
  },
  orders: {
    list: () => request("/orders"),
    updateStatus: (id, payload) => request(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify(payload) }),
  },
  issues: {
    list: () => request("/issues"),
    create: (payload) => request("/issues", { method: "POST", body: JSON.stringify(payload) }),
  },
  audit: () => request("/audit"),
  users: {
    list: () => request("/users"),
  },
  optimization: {
    allocation: (payload) => request("/optimization/allocation", { method: "POST", body: JSON.stringify(payload) }),
    route: (payload) => request("/optimization/route", { method: "POST", body: JSON.stringify(payload) }),
  },
};

export const mockApi = {
  customerOrders: [
    {
      id: "ORD-1042",
      orderId: "ORD-1042",
      product: "Rice 5kg",
      quantity: 20,
      orderDate: "2026-12-12",
      assignedWarehouse: "North Distribution Center",
      status: "Processing",
      orderStatus: "Processing",
      deliveryStatus: "Pending",
    },
    {
      id: "ORD-1039",
      orderId: "ORD-1039",
      product: "Milk 1L",
      quantity: 12,
      orderDate: "2026-12-08",
      assignedWarehouse: "Central Fulfillment Hub",
      status: "Delivered",
      orderStatus: "Delivered",
      deliveryStatus: "Delivered",
    },
    {
      id: "ORD-1035",
      orderId: "ORD-1035",
      product: "Wheat Flour 5kg",
      quantity: 6,
      orderDate: "2026-12-04",
      assignedWarehouse: "South Storage Center",
      status: "Confirmed",
      orderStatus: "Confirmed",
      deliveryStatus: "Awaiting dispatch",
    },
  ],
  warehouseDashboard: {
    inventoryRecords: 1248,
    availableStock: 18420,
    reservedStock: 2180,
    damagedStock: 315,
    pendingOrders: 36,
    openIssues: 5,
    reliability: [
      { classification: "Verified", count: 982 },
      { classification: "Needs Review", count: 211 },
      { classification: "Unreliable", count: 55 },
    ],
    recentActivities: [
      { id: "ACT-301", activity: "Physical count submitted", relatedRecord: "SKU-1001 · North DC", time: "Today, 10:42", status: "Needs Review" },
      { id: "ACT-300", activity: "Stock received and verified", relatedRecord: "SKU-1003 · Central Hub", time: "Today, 09:18", status: "Verified" },
      { id: "ACT-299", activity: "Damage issue reported", relatedRecord: "SKU-1002 · Central Hub", time: "Yesterday, 16:05", status: "Open" },
    ],
    alerts: [
      { id: "ALT-01", alert: "Physical verification overdue", relatedRecord: "SKU-1002 · Central Hub", severity: "High" },
      { id: "ALT-02", alert: "Road connection blocked", relatedRecord: "RD-02 · Agra - Jaipur", severity: "High" },
      { id: "ALT-03", alert: "5 inventory issues need review", relatedRecord: "Issue queue", severity: "Review" },
    ],
  },
  adminWarehouses: [
    { id: "WH-001", name: "North Distribution Center", location: "Delhi", capacity: "5,000 units", status: "Active" },
    { id: "WH-002", name: "Central Fulfillment Hub", location: "Agra", capacity: "3,500 units", status: "Active" },
    { id: "WH-003", name: "South Storage Center", location: "Hyderabad", capacity: "4,000 units", status: "Near capacity" },
  ],
  customerProducts: [
    { sku: "SKU-1001", name: "Rice 5kg", description: "Packaged rice for household use.", availability: "Available" },
    { sku: "SKU-1002", name: "Milk 1L", description: "One-litre sealed dairy product.", availability: "Limited" },
    { sku: "SKU-1003", name: "Wheat Flour 5kg", description: "Packaged wheat flour.", availability: "Available" },
    { sku: "SKU-1004", name: "Cooking Oil 1L", description: "Cooking oil refill pack.", availability: "Available" },
  ],
};
