import { Fragment, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import StatCard from "../components/StatCard";
import { mockApi } from "../services/api.js";

const adminSections = {
  overview: "Admin Overview",
  warehouses: "Warehouse Management",
  inventory: "Inventory Management",
  roads: "Road Network Management",
  users: "User & Role Management",
  audit: "Audit History",
  issues: "Issues Management",
};

const warehouseSections = {
  overview: "Warehouse Dashboard",
  verification: "Inventory Verification",
  reliability: "Inventory Reliability",
  forecast: "Demand Forecasting",
  anomalies: "Inventory Anomaly Detection",
  issues: "Issue Management",
  simulation: "Disruption Simulation",
  allocation: "Alternative Warehouse Allocation",
  routes: "Route Optimization",
  orders: "Order Processing",
  audit: "Audit Verification",
};

const customerSections = {
  overview: "Customer Overview",
  catalog: "Product Catalogue",
  availability: "Product Availability",
  "place-order": "Order Placement",
  orders: "Customer Orders",
  tracking: "Order Tracking",
  notifications: "Notifications",
  support: "Support & Complaints",
};

function DemoBanner() {
  return (
    <div className="alert alert-info d-flex align-items-start gap-2" role="status">
      <i className="bi bi-info-circle fs-5"></i>
      <div>
        <strong>Frontend demo data</strong>
        <div className="small">Sample records are clearly separated from real company data and remain in browser state until the Express API is connected.</div>
      </div>
    </div>
  );
}

function StatusBadge({ value }) {
  const normalized = String(value).toLowerCase();
  const tone = /active|verified|delivered|available|completed|healthy|feasible|resolved/.test(normalized)
    ? "success"
    : /blocked|unreliable|critical|rejected|tampered/.test(normalized)
      ? "danger"
      : /review|pending|processing|dispatched|needs|attention|high/.test(normalized)
        ? "warning"
        : "secondary";
  return <span className={`badge text-bg-${tone}`}>{value}</span>;
}

function DataTable({ columns, rows = [], actions, emptyMessage = "No matching records.", expandedRowId, renderExpanded }) {
  const safeRows = Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object") : [];
  return (
    <div className="card border-0 shadow-sm">
      <div className="card-body">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                {columns.map((column) => <th key={column}>{column}</th>)}
                {actions && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {safeRows.map((row, rowIndex) => {
                const rowId = row?.id ?? rowIndex;
                return (
                  <Fragment key={rowId}>
                    <tr key={rowId}>
                      {columns.map((column) => {
                        const key = column.toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, letter) => letter.toUpperCase());
                        const value = row?.[key] ?? row?.[column] ?? "-";
                        return (
                          <td key={column}>
                            {/(status|severity|classification|availability|integrity|role|priority)/i.test(column)
                              ? <StatusBadge value={value} />
                              : value}
                          </td>
                        );
                      })}
                      {actions && <td>{actions(row)}</td>}
                    </tr>
                    {expandedRowId === rowId && renderExpanded && (
                      <tr key={`${rowId}-details`}>
                        <td colSpan={columns.length + (actions ? 1 : 0)}>{renderExpanded(row)}</td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {safeRows.length === 0 && (
                <tr><td colSpan={columns.length + (actions ? 1 : 0)} className="text-center text-secondary py-4">{emptyMessage}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AdminWorkspace({ section }) {
  const [warehouses, setWarehouses] = useState(mockApi.adminWarehouses);
  const [search, setSearch] = useState("");

  if (section === "overview") {
    return (
      <>
        <DemoBanner />
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Warehouses" value="8" icon="bi-buildings" note="Demo network" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Inventory Records" value="1,248" icon="bi-box-seam" note="Across 8 sites" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Orders" value="36" icon="bi-receipt" note="Open and recent" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Active Issues" value="5" icon="bi-exclamation-diamond" note="Needs review" color="danger" /></div>
        </div>
        <DataTable
          columns={["Activity", "Record", "Responsible", "Status"]}
          rows={[
            { activity: "Inventory quantity changed", record: "SKU-1001", responsible: "A. Khan", status: "Verified" },
            { activity: "Warehouse status updated", record: "WH-003", responsible: "N. Singh", status: "Active" },
            { activity: "Issue assigned", record: "ISS-112", responsible: "M. Patel", status: "In progress" },
          ]}
        />
      </>
    );
  }

  if (section === "warehouses") {
    const filtered = warehouses.filter((item) => `${item.name} ${item.location}`.toLowerCase().includes(search.toLowerCase()));
    return (
      <>
        <DemoBanner />
        <div className="d-flex gap-2 mb-3">
          <input className="form-control" placeholder="Search warehouses..." value={search} onChange={(event) => setSearch(event.target.value)} />
          <button className="btn btn-primary text-nowrap" onClick={() => setWarehouses((current) => [...current, { id: `WH-${current.length + 1}`, name: "New Demo Warehouse", location: "City", capacity: "5,000", status: "Active" }])}>
            <i className="bi bi-plus-lg me-2"></i>Add
          </button>
        </div>
        <DataTable
          columns={["ID", "Warehouse", "Location", "Capacity", "Status"]}
          rows={filtered}
          actions={(row) => (
            <button className="btn btn-outline-secondary btn-sm" onClick={() => setWarehouses((current) => current.map((item) => item.id === row.id ? { ...item, status: item.status === "Active" ? "Inactive" : "Active" } : item))}>
              Toggle status
            </button>
          )}
        />
      </>
    );
  }

  const sectionRows = {
    inventory: [
      { id: "SKU-1001", product: "Rice 5kg", warehouse: "North DC", recorded: 240, reserved: 40, damaged: 10, verified: 180, usable: 190, status: "Needs Review" },
      { id: "SKU-1002", product: "Milk 1L", warehouse: "Central Hub", recorded: 18, reserved: 5, damaged: 2, verified: 11, usable: 11, status: "Unreliable" },
    ],
    roads: [
      { id: "RD-01", road: "Delhi - Agra", distance: "235 km", status: "Available" },
      { id: "RD-02", road: "Agra - Jaipur", distance: "240 km", status: "Blocked" },
    ],
    users: [
      { id: "USR-01", name: "Aarav Shah", role: "Admin", status: "Active" },
      { id: "USR-02", name: "Meera Patel", role: "Warehouse Manager", status: "Active" },
      { id: "USR-03", name: "Dev Singh", role: "Customer", status: "Active" },
    ],
    audit: [
      { id: "AUD-201", action: "Inventory verified", record: "SKU-1001", previous: "180", updated: "190", reason: "Physical count", status: "Verified" },
    ],
    issues: [
      { id: "ISS-112", type: "Delivery", linked: "ORD-1042", evidence: "Attached", assigned: "M. Patel", status: "In progress" },
    ],
  };
  const definitions = {
    inventory: ["ID", "Product", "Warehouse", "Recorded", "Reserved", "Damaged", "Verified", "Usable", "Status"],
    roads: ["ID", "Road", "Distance", "Status"],
    users: ["ID", "Name", "Role", "Status"],
    audit: ["ID", "Action", "Record", "Previous", "Updated", "Reason", "Status"],
    issues: ["ID", "Type", "Linked", "Evidence", "Assigned", "Status"],
  };
  return (
    <>
      <DemoBanner />
      <DataTable columns={definitions[section]} rows={sectionRows[section] || []} />
    </>
  );
}

function WarehouseWorkspace({ section }) {
  const [notice, setNotice] = useState("");
  const [warehouse, setWarehouse] = useState("Central Fulfillment Hub");
  const [physical, setPhysical] = useState("");
  const [recorded, setRecorded] = useState(240);

  if (section === "overview") {
    const dashboard = mockApi.warehouseDashboard || {};
    const reliability = Array.isArray(dashboard.reliability) ? dashboard.reliability : [];
    const alerts = Array.isArray(dashboard.alerts) ? dashboard.alerts : [];
    const recentActivities = Array.isArray(dashboard.recentActivities) ? dashboard.recentActivities : [];
    const formatMetric = (value) => Number(value ?? 0).toLocaleString();
    return (
      <>
        <DemoBanner />
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Total Inventory Records" value={formatMetric(dashboard.inventoryRecords)} icon="bi-box-seam" note="Demo records across warehouses" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Available Stock" value={formatMetric(dashboard.availableStock)} icon="bi-boxes" note="Units available for operations" color="success" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Reserved Stock" value={formatMetric(dashboard.reservedStock)} icon="bi-lock" note="Units reserved for orders" color="info" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Damaged Stock" value={formatMetric(dashboard.damagedStock)} icon="bi-bandaid" note="Units excluded from usable stock" color="danger" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Pending Orders" value={formatMetric(dashboard.pendingOrders)} icon="bi-receipt" note="Awaiting processing" color="warning" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Open Inventory Issues" value={formatMetric(dashboard.openIssues)} icon="bi-exclamation-diamond" note="Require review" color="danger" /></div>
        </div>
        <div className="row g-3 mb-4">
          <div className="col-12 col-xl-5">
            <section className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <h3 className="h6 fw-bold">Inventory Reliability Summary</h3>
                <p className="small text-secondary">Demo classifications based on sample verification and issue data.</p>
                {reliability.length === 0 && <p className="text-secondary mb-0">No reliability summary available.</p>}
                {reliability.map((item) => (
                  <div className="d-flex justify-content-between align-items-center border-bottom py-2" key={item.classification}>
                    <span>{item.classification}</span><strong>{formatMetric(item.count)}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="col-12 col-xl-7">
            <section className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <h3 className="h6 fw-bold">Alerts &amp; Notifications</h3>
                {alerts.length === 0
                  ? <p className="text-secondary mb-0">No active alerts.</p>
                  : alerts.map((alert) => (
                    <div className="d-flex flex-wrap justify-content-between gap-2 border-bottom py-2" key={alert.id}>
                      <span>{alert.alert}<small className="d-block text-secondary">{alert.relatedRecord}</small></span>
                      <StatusBadge value={alert.severity} />
                    </div>
                  ))}
              </div>
            </section>
          </div>
        </div>
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body">
            <h3 className="h6 fw-bold">Recent Inventory Activities</h3>
            <DataTable columns={["Activity", "Related Record", "Time", "Status"]} rows={recentActivities} emptyMessage="No recent inventory activities." />
          </div>
        </div>
        <section className="card border-0 shadow-sm">
          <div className="card-body">
            <h3 className="h6 fw-bold mb-3">Warehouse Operations</h3>
            <div className="d-flex flex-wrap gap-2">
              {[
                ["verification", "Inventory Verification", "bi-clipboard-check"],
                ["reliability", "Inventory Reliability", "bi-shield-check"],
                ["orders", "Order Processing", "bi-receipt"],
                ["issues", "Issues", "bi-exclamation-diamond"],
                ["forecast", "Demand Forecasting", "bi-bar-chart"],
                ["allocation", "Optimization", "bi-diagram-3"],
                ["audit", "Audit History", "bi-clock-history"],
              ].map(([path, label, icon]) => (
                <Link className="btn btn-outline-primary" to={`/warehouse/${path}`} key={path}>
                  <i className={`bi ${icon} me-2`} aria-hidden="true"></i>{label}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </>
    );
  }

  if (section === "verification") {
    const discrepancy = physical === "" ? null : Number(physical) - recorded;
    return (
      <>
        <DemoBanner />
        <div className="card border-0 shadow-sm mb-4"><div className="card-body">
          <div className="row g-3">
            <div className="col-12 col-md-4"><label className="form-label">Warehouse</label><select className="form-select" value={warehouse} onChange={(event) => setWarehouse(event.target.value)}><option>Central Fulfillment Hub</option><option>North Distribution Center</option></select></div>
            <div className="col-12 col-md-4"><label className="form-label">Product / SKU</label><select className="form-select" onChange={(event) => setRecorded(event.target.value === "SKU-1002" ? 18 : 240)}><option>SKU-1001 - Rice 5kg</option><option>SKU-1002 - Milk 1L</option></select></div>
            <div className="col-12 col-md-4"><label className="form-label">Physical quantity</label><input className="form-control" type="number" min="0" value={physical} onChange={(event) => setPhysical(event.target.value)} /></div>
          </div>
          <div className="mt-3 d-flex flex-wrap gap-3 align-items-center">
            <span><strong>Recorded:</strong> {recorded}</span>
            {discrepancy !== null && <span><strong>Discrepancy:</strong> {discrepancy > 0 ? "+" : ""}{discrepancy}</span>}
            <button className="btn btn-primary ms-md-auto" disabled={physical === ""} onClick={() => setNotice("Verification recorded in browser demo state; backend submission is not available.")}>Submit verification</button>
          </div>
          {notice && <div className="alert alert-success mt-3 mb-0">{notice}</div>}
        </div></div>
        <DataTable columns={["Date", "Warehouse", "SKU", "Recorded", "Verified", "Discrepancy", "Status"]} rows={[
          { date: "2026-12-10", warehouse, sku: "SKU-1001", recorded: 240, verified: 232, discrepancy: -8, status: "Needs Review" },
        ]} />
      </>
    );
  }

  if (section === "reliability") {
    return (
      <>
        <DemoBanner />
        <DataTable columns={["SKU", "Warehouse", "Classification", "History", "Verification Freshness", "Unresolved Issues", "Audit Integrity", "Explanation"]} rows={[
          { sku: "SKU-1001", warehouse: "North DC", classification: "Verified", history: "Low discrepancy", verificationFreshness: "3 days", unresolvedIssues: "0", auditIntegrity: "Intact", explanation: "Recent verification, minor history, no unresolved issues" },
          { sku: "SKU-1002", warehouse: "Central Hub", classification: "Unreliable", history: "Repeated discrepancy", verificationFreshness: "21 days", unresolvedIssues: "2", auditIntegrity: "Review needed", explanation: "Stale verification, repeated discrepancies, unresolved issues" },
        ]} />
      </>
    );
  }

  if (section === "forecast") {
    return (
      <>
        <DemoBanner />
        <div className="card border-0 shadow-sm mb-4"><div className="card-body">
          <div className="row g-3"><div className="col-md-4"><label className="form-label">Product / SKU</label><select className="form-select"><option>SKU-1001 - Rice 5kg</option><option>SKU-1002 - Milk 1L</option></select></div><div className="col-md-4"><label className="form-label">Warehouse</label><select className="form-select"><option>Central Hub</option></select></div><div className="col-md-4"><label className="form-label">Forecast period</label><select className="form-select"><option>Next 30 days</option><option>Next 7 days</option></select></div></div>
        </div></div>
        <DataTable columns={["Week", "Historical Demand", "Forecast Status"]} rows={[
          { week: "Week 1", historicalDemand: "180 units", forecastStatus: "Backend model required" },
          { week: "Week 2", historicalDemand: "205 units", forecastStatus: "Backend model required" },
        ]} />
      </>
    );
  }

  if (section === "anomalies") {
    return <><DemoBanner /><DataTable columns={["SKU", "Warehouse", "Observed", "Anomaly Status", "Severity", "Review Status"]} rows={[
      { sku: "SKU-1002", warehouse: "Central Hub", observed: "18 units", anomalyStatus: "Flagged", severity: "High", reviewStatus: "Needs Review" },
    ]} /></>;
  }

  if (section === "issues") {
    return <><DemoBanner /><div className="d-flex justify-content-end mb-3"><button className="btn btn-primary" onClick={() => setNotice("The issue creation form is ready for future API submission.")}><i className="bi bi-plus-lg me-2"></i>Create issue</button></div>{notice && <div className="alert alert-info">{notice}</div>}<DataTable columns={["ID", "Type", "Linked Record", "Evidence", "Assigned", "Status"]} rows={[
      { id: "ISS-112", type: "Delivery", linkedRecord: "ORD-1042", evidence: "1 attachment", assigned: "M. Patel", status: "In progress" },
      { id: "ISS-113", type: "Inventory", linkedRecord: "SKU-1002", evidence: "No evidence", assigned: "Unassigned", status: "Open" },
    ]} /></>;
  }

  if (section === "simulation") {
    return <><DemoBanner /><div className="card border-0 shadow-sm mb-4"><div className="card-body"><div className="row g-3"><div className="col-md-4"><label className="form-label">Scenario</label><select className="form-select"><option>Warehouse shutdown</option><option>Blocked road</option></select></div><div className="col-md-4"><label className="form-label">Affected asset</label><select className="form-select"><option>Central Hub</option><option>RD-02 Agra - Jaipur</option></select></div><div className="col-md-4"><label className="form-label">Severity</label><select className="form-select"><option>Moderate</option><option>Severe</option></select></div></div><button className="btn btn-primary mt-3" onClick={() => setNotice("Simulated scenario marked for prototype testing. No operational system was changed.")}>Run simulation</button>{notice && <div className="alert alert-warning mt-3 mb-0">{notice}</div>}</div></div></>;
  }

  if (section === "allocation") {
    return <><DemoBanner /><DataTable columns={["Warehouse", "Recorded Stock", "Reserved", "Damaged", "Usable Stock", "Reliability", "Capacity", "Operational Status", "Route Feasibility"]} rows={[
      { warehouse: "North DC", recordedStock: "240", reserved: "40", damaged: "10", usableStock: "190", reliability: "Verified", capacity: "82%", operationalStatus: "Active", routeFeasibility: "Feasible" },
      { warehouse: "Central Hub", recordedStock: "18", reserved: "5", damaged: "2", usableStock: "11", reliability: "Unreliable", capacity: "70%", operationalStatus: "Active", routeFeasibility: "Available" },
    ]} /></>;
  }

  if (section === "routes") {
    return <><DemoBanner /><DataTable columns={["Source", "Destination", "Calculated Route", "Distance", "Feasibility", "Alternative"]} rows={[
      { source: "North DC", destination: "Jaipur", calculatedRoute: "Delhi - Jaipur", distance: "278 km", feasibility: "Feasible", alternative: "Delhi - Agra - Jaipur" },
      { source: "Central Hub", destination: "Jaipur", calculatedRoute: "Agra - Jaipur", distance: "240 km", feasibility: "Blocked", alternative: "Agra - Delhi - Jaipur" },
    ]} /></>;
  }

  if (section === "orders") {
    return <><DemoBanner /><DataTable columns={["Order ID", "Product", "Quantity", "Priority", "Warehouse", "Allocation", "Processing", "Delivery"]} rows={[
      { orderId: "ORD-1042", product: "Rice 5kg", quantity: "20", priority: "High", warehouse: "North DC", allocation: "Pending", processing: "Processing", delivery: "Pending" },
      { orderId: "ORD-1044", product: "Milk 1L", quantity: "12", priority: "Urgent", warehouse: "Central Hub", allocation: "Needs Review", processing: "Pending", delivery: "Pending" },
    ]} /></>;
  }

  if (section === "audit") {
    return (
      <>
        <DemoBanner />
        <div className="alert alert-warning" role="status">
          <i className="bi bi-shield-exclamation me-2"></i>
          Demo audit records are not verified by a backend. Integrity checks are handled by backend services.
        </div>
        <DataTable columns={["Event", "Actor", "Action", "Related Record", "Timestamp", "Integrity Status"]} rows={[
          { event: "AUD-201", actor: "A. Khan", action: "Inventory verified", relatedRecord: "SKU-1001", timestamp: "2026-12-10 14:32", integrityStatus: "Not checked (demo)" },
          { event: "AUD-202", actor: "N. Singh", action: "Warehouse status updated", relatedRecord: "WH-003", timestamp: "2026-12-10 15:06", integrityStatus: "Not checked (demo)" },
        ]} />
      </>
    );
  }

  return <DemoBanner />;
}

function CustomerWorkspace({ section }) {
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [orderStatus, setOrderStatus] = useState("All");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const getOrderStatus = (order) => order.orderStatus || order.status || "Unknown";
  const products = (Array.isArray(mockApi.customerProducts) ? mockApi.customerProducts : [])
    .filter((item) => `${item.name} ${item.sku}`.toLowerCase().includes(search.toLowerCase()));
  const orders = Array.isArray(mockApi.customerOrders) ? mockApi.customerOrders : [];
  const filteredOrders = orders.filter((order) => {
    const matchesSearch = `${order.orderId} ${order.product} ${order.assignedWarehouse}`
      .toLowerCase().includes(search.toLowerCase());
    const matchesStatus = orderStatus === "All" || getOrderStatus(order) === orderStatus;
    return matchesSearch && matchesStatus;
  });
  const orderStatuses = [...new Set(orders.map(getOrderStatus))];

  if (section === "overview") {
    return (
      <>
        <DemoBanner />
        <div className="card border-0 shadow-sm mb-4"><div className="card-body"><h2 className="h5 fw-bold">Welcome to SupplyChainIQ</h2><p className="text-secondary mb-0">Browse available products, place demo orders, and track their progress.</p></div></div>
        <div className="row g-3 mb-4"><div className="col-md-4"><StatCard title="Available Products" value="4" icon="bi-grid" note="Customer-safe view" /></div><div className="col-md-4"><StatCard title="Active Orders" value="2" icon="bi-receipt" note="Processing or dispatched" /></div><div className="col-md-4"><StatCard title="Notifications" value="3" icon="bi-bell" note="Recent updates" /></div></div>
        <DataTable columns={["Order", "Product", "Status", "Delivery"]} rows={[{ order: "ORD-1042", product: "Rice 5kg", status: "Processing", delivery: "Pending" }]} />
      </>
    );
  }

  if (section === "catalog" || section === "availability") {
    return (
      <>
        <DemoBanner />
        <div className="mb-3"><input className="form-control" placeholder="Search products or SKU..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="row g-3">{products.map((product) => (
          <div className="col-12 col-md-6 col-xl-3" key={product.sku}><div className="card border-0 shadow-sm h-100"><div className="card-body"><span className="text-secondary small">{product.sku}</span><h3 className="h6 fw-bold mt-1">{product.name}</h3><p className="text-secondary small">{product.description}</p><StatusBadge value={product.availability} /></div></div></div>
        ))}</div>
      </>
    );
  }

  if (section === "place-order") {
    return (
      <>
        <DemoBanner />
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h2 className="h6 fw-bold mb-3">Place a demo order</h2>
            <form onSubmit={(event) => { event.preventDefault(); setNotice("Demo order confirmation created locally. No order was sent to the backend."); }}>
              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="order-product">Product</label>
                  <select className="form-select" id="order-product">
                    {mockApi.customerProducts.map((product) => (
                      <option key={product.sku} value={product.sku}>{product.name} ({product.sku})</option>
                    ))}
                  </select>
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="order-quantity">Quantity</label>
                  <input className="form-control" id="order-quantity" type="number" min="1" defaultValue="1" required />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="order-address">Delivery address</label>
                  <textarea className="form-control" id="order-address" rows="3" required></textarea>
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="order-priority">Priority</label>
                  <select className="form-select" id="order-priority">
                    <option>Normal</option>
                    <option>High</option>
                    <option>Urgent</option>
                  </select>
                </div>
              </div>
              <button className="btn btn-primary mt-3" type="submit">
                <i className="bi bi-bag-check me-2"></i>Submit order
              </button>
            </form>
            {notice && <div className="alert alert-success mt-3 mb-0">{notice}</div>}
          </div>
        </div>
      </>
    );
  }

  if (section === "orders") {
    const activeOrders = orders.filter((order) => !/delivered|cancelled/i.test(getOrderStatus(order))).length;
    const deliveredOrders = orders.filter((order) => /delivered/i.test(order.deliveryStatus || getOrderStatus(order))).length;
    return (
      <>
        <DemoBanner />
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-4"><StatCard title="Total Orders" value={orders.length} icon="bi-receipt" note="Demo order history" /></div>
          <div className="col-12 col-md-4"><StatCard title="Active Orders" value={activeOrders} icon="bi-box-seam" note="In progress or awaiting dispatch" color="warning" /></div>
          <div className="col-12 col-md-4"><StatCard title="Delivered Orders" value={deliveredOrders} icon="bi-check2-circle" note="Completed deliveries" color="success" /></div>
        </div>
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
              <h3 className="h6 fw-bold mb-0">Orders</h3>
              <div className="d-flex flex-wrap gap-2">
                <input
                  aria-label="Search orders"
                  className="form-control"
                  placeholder="Search order, product or warehouse..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <select
                  aria-label="Filter orders by status"
                  className="form-select"
                  value={orderStatus}
                  onChange={(event) => setOrderStatus(event.target.value)}
                >
                  <option value="All">All statuses</option>
                  {orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </div>
            </div>
            <DataTable
              columns={["Order ID", "Product", "Quantity", "Order Date", "Assigned Warehouse", "Order Status", "Delivery Status"]}
              rows={filteredOrders}
              actions={(order) => (
                <button
                  aria-expanded={expandedOrderId === order.id}
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)}
                  type="button"
                >
                  {expandedOrderId === order.id ? "Hide details" : "View details"}
                </button>
              )}
              emptyMessage={orders.length === 0 ? "You have no orders yet." : "No orders match your search and status filter."}
              expandedRowId={expandedOrderId}
              renderExpanded={(order) => (
                <div className="p-2">
                  <strong>{order.orderId}</strong>
                  <span className="d-block text-secondary small mt-1">
                    {order.quantity} × {order.product} · Ordered {order.orderDate} · Fulfilled by {order.assignedWarehouse}
                  </span>
                  <span className="d-block text-secondary small">                  Order status: {getOrderStatus(order)} · Delivery status: {order.deliveryStatus || "Not available"}</span>
                </div>
              )}
            />
          </div>
        </div>
      </>
    );
  }

  if (section === "tracking") {
    return (
      <>
        <DemoBanner />
        <div className="card border-0 shadow-sm"><div className="card-body"><h2 className="h6 fw-bold">Order ORD-1042</h2><ol className="list-group list-group-flush">{["Order confirmed", "Processing", "Warehouse allocation", "Dispatched", "Delivered"].map((step, index) => <li className="list-group-item d-flex align-items-center" key={step}><i className={`bi ${index < 2 ? "bi-check-circle-fill text-success" : "bi-circle text-secondary"} me-3`}></i>{step}{index === 1 && <span className="badge text-bg-warning ms-auto">Current demo stage</span>}</li>)}</ol></div></div>
      </>
    );
  }

  if (section === "notifications") {
    return <><DemoBanner /><DataTable columns={["Notification", "Order", "Date", "Status"]} rows={[
      { notification: "Order confirmation received", order: "ORD-1042", date: "2026-12-12", status: "Read" },
      { notification: "Allocation is under review", order: "ORD-1042", date: "2026-12-13", status: "New" },
    ]} /></>;
  }

  if (section === "support") {
    return (
      <>
        <DemoBanner />
        <div className="card border-0 shadow-sm mb-4"><div className="card-body"><h2 className="h6 fw-bold">Report an issue</h2><form onSubmit={(event) => { event.preventDefault(); setNotice("Complaint details were captured in browser demo state only."); }}><div className="row g-3"><div className="col-md-4"><label className="form-label">Issue type</label><select className="form-select"><option>Delivery</option><option>Inventory</option><option>Support</option></select></div><div className="col-md-4"><label className="form-label">Link to order</label><select className="form-select"><option>ORD-1042</option><option>ORD-1039</option></select></div><div className="col-md-4"><label className="form-label">Evidence attachment</label><input className="form-control" type="file" /></div><div className="col-12"><label className="form-label">Description</label><textarea className="form-control" rows="3" required></textarea></div></div><button className="btn btn-primary mt-3" type="submit">Submit complaint</button></form>{notice && <div className="alert alert-success mt-3 mb-0">{notice}</div>}</div></div>
      </>
    );
  }

  return <DemoBanner />;
}

export default function RoleWorkspace({ role }) {
  const location = useLocation();
  const pathname = location.pathname.replace(/\/+$/, "") || "/";
  const section = pathname.split("/").filter(Boolean).slice(-1)[0];
  const roleRoot = role === "Admin" ? "/admin" : role === "Warehouse Manager" ? "/warehouse" : "/customer";
  const normalizedSection = pathname === roleRoot ? "overview" : section;
  const sections = role === "Admin" ? adminSections : role === "Warehouse Manager" ? warehouseSections : customerSections;
  if (!sections[normalizedSection]) {
    const dashboardRoute = role === "Admin" ? "/admin" :
      role === "Warehouse Manager" ? "/warehouse" : "/customer";
    return <Navigate to={dashboardRoute} replace />;
  }
  const title = sections[normalizedSection] || sections.overview;
  const content = role === "Admin"
    ? <AdminWorkspace section={normalizedSection} />
    : role === "Warehouse Manager"
      ? <WarehouseWorkspace section={normalizedSection} />
      : <CustomerWorkspace section={normalizedSection} />;

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div><h2 className="h5 fw-bold mb-1">{title}</h2><p className="text-secondary mb-0">{role} operations workspace</p></div>
        <span className="badge text-bg-primary">{role}</span>
      </div>
      {content}
    </>
  );
}
