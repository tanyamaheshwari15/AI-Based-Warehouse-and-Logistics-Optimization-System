import { Fragment, useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import StatCard from "../components/StatCard";
import { api } from "../services/api.js";
import useApiResource from "../hooks/useApiResource.js";

const adminSections = {
  overview: "Admin Overview",
  warehouses: "Warehouse Management",
  inventory: "Inventory Management",
  orders: "Order Management",
  roads: "Road Network Management",
  users: "User & Role Management",
  audit: "Audit History",
  issues: "Issues Management",
  optimization: "Warehouse & Route Optimization",
  insights: "AI Insights",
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

const adminLoaders = {
  overview: async () => {
    const [users, warehouses, inventory, orders, issues, audit] = await Promise.all([
      api.users.list(), api.warehouses.list(), api.inventory.list(),
      api.orders.list(), api.issues.list(), api.audit.list(),
    ]);
    return {
      users: users.data || [],
      warehouses: warehouses.data || [],
      inventory: inventory.data || [],
      orders: orders.data || [],
      issues: issues.data || [],
      audit: audit.data || [],
    };
  },
  warehouses: api.warehouses.list,
  inventory: api.inventory.list,
  orders: api.orders.list,
  roads: api.roads.list,
  users: api.users.list,
  audit: api.audit.list,
  issues: api.issues.list,
};

const warehouseLoaders = {
  overview: async () => {
    const [warehouses, inventory, orders, issues, audit] = await Promise.all([
      api.warehouses.list(), api.inventory.list(),
      api.orders.list(), api.issues.list(), api.audit.list(),
    ]);
    return {
      warehouses: warehouses.data || [],
      inventory: inventory.data || [],
      orders: orders.data || [],
      issues: issues.data || [],
      audit: audit.data || [],
    };
  },
  verification: api.inventory.list,
  reliability: async () => {
    const [inventory, issues] = await Promise.all([api.inventory.list(), api.issues.list()]);
    return { inventory: inventory.data || [], issues: issues.data || [] };
  },
  orders: api.orders.list,
  issues: api.issues.list,
  audit: api.audit.list,
};

const customerLoaders = {
  overview: async () => {
    const [catalog, orders] = await Promise.all([api.inventory.catalog(), api.orders.list()]);
    return { catalog: catalog.data || [], orders: orders.data || [] };
  },
  catalog: api.inventory.catalog,
  availability: api.inventory.catalog,
  "place-order": api.inventory.catalog,
  orders: api.orders.list,
  support: api.issues.list,
  tracking: api.orders.list,
};

function ApiLoadState({ loading, error, onRetry, children }) {
  if (loading) {
    return <div className="alert alert-light border" role="status"><span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Loading records…</div>;
  }
  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        <div>{error}</div>
        <button className="btn btn-outline-danger btn-sm mt-2" onClick={onRetry} type="button">Retry</button>
      </div>
    );
  }
  return children;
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
  const { data, loading, error, reload } = useApiResource(adminLoaders[section] || null);
  const { data: userData, loading: usersLoading, error: usersError, reload: reloadUsers } =
    useApiResource(section === "warehouses" ? api.users.list : null);
  const { data: issueWarehouseData, loading: issueWarehousesLoading, error: issueWarehousesError, reload: reloadIssueWarehouses } =
    useApiResource(section === "issues" ? api.warehouses.list : null);
  const { data: inventoryWarehouseData, loading: inventoryWarehousesLoading, error: inventoryWarehousesError, reload: reloadInventoryWarehouses } =
    useApiResource(section === "inventory" ? api.warehouses.list : null);
  const [showWarehouseForm, setShowWarehouseForm] = useState(false);
  const [showInventoryForm, setShowInventoryForm] = useState(false);
  const [editingInventoryId, setEditingInventoryId] = useState("");
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [showManagedUserForm, setShowManagedUserForm] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [showRoadForm, setShowRoadForm] = useState(false);
  const [search, setSearch] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [mutationNotice, setMutationNotice] = useState("");
  const [mutationLoading, setMutationLoading] = useState(false);

  if (["optimization", "insights"].includes(section)) {
    const feature = section === "optimization" ? "Warehouse and route optimization" : "AI insights";
    return <div className="alert alert-info" role="status">
      <h3 className="h6 fw-bold">{feature}</h3>
      <p className="mb-0">This feature is unavailable because the backend does not provide a corresponding endpoint. No simulated or estimated results are shown.</p>
    </div>;
  }

  if (section === "overview") {
    const overview = data || {};
    const inventory = Array.isArray(overview.inventory) ? overview.inventory : [];
    const orders = Array.isArray(overview.orders) ? overview.orders : [];
    const issues = Array.isArray(overview.issues) ? overview.issues : [];
    const audit = Array.isArray(overview.audit) ? overview.audit : [];
    const activeIssues = issues.filter((issue) => !["Resolved", "Closed"].includes(issue.status));
    const orderStatuses = Object.entries(orders.reduce((counts, order) => {
      const status = order.deliveryStatus || "Unknown";
      counts[status] = (counts[status] || 0) + 1;
      return counts;
    }, {})).map(([status, count]) => ({ status, count }));
    const recentActivities = audit.slice(0, 8).map((event) => ({
      id: event.id || event._id,
      activity: event.action,
      record: `${event.entityType}: ${event.entityId}`,
      responsible: event.actor?.name || "Unknown user",
      status: event.updatedValue?.deliveryStatus || event.updatedValue?.verificationStatus || "Recorded",
    }));
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Users" value={(overview.users || []).length} icon="bi-people" note="Registered accounts" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Warehouses" value={(overview.warehouses || []).length} icon="bi-buildings" note="Registered locations" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Inventory Records" value={inventory.length} icon="bi-box-seam" note={`${inventory.reduce((total, item) => total + Number(item.usableQuantity || 0), 0).toLocaleString()} usable units`} /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Orders" value={orders.length} icon="bi-receipt" note="All customer orders" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Active Issues" value={activeIssues.length} icon="bi-exclamation-diamond" note="Not resolved or closed" color="danger" /></div>
        </div>
        <div className="row g-4">
          <div className="col-12 col-xl-5">
            <h3 className="h6 fw-bold">Order status distribution</h3>
            <DataTable columns={["Status", "Count"]} rows={orderStatuses} emptyMessage="No orders are available." />
          </div>
          <div className="col-12 col-xl-7">
            <h3 className="h6 fw-bold">Recent audit activity</h3>
            <DataTable columns={["Activity", "Record", "Responsible", "Status"]} rows={recentActivities} emptyMessage="No audit events have been recorded." />
          </div>
        </div>
      </ApiLoadState>
    );
  }

  if (section === "warehouses") {
    const records = Array.isArray(data) ? data : [];
    const managers = Array.isArray(userData) ? userData.filter((user) => user.role === "Warehouse Manager" && user.accountStatus === "Active") : [];
    const managerNames = new Map((Array.isArray(userData) ? userData : []).map((user) => [user.id || user._id, user.name]));
    const filtered = records
      .filter((item) => `${item.name} ${item.location} ${item.warehouseId}`.toLowerCase().includes(search.toLowerCase()))
      .map((item) => ({
        ...item,
        id: item._id,
        warehouse: item.name,
        status: item.operationalStatus,
        assignedManagerId: item.assignedManager || "",
        assignedManager: managerNames.get(item.assignedManager) || "Unassigned",
      }));
    return (
      <>
        <ApiLoadState loading={loading || usersLoading} error={error || usersError} onRetry={error ? reload : reloadUsers}>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <input className="form-control flex-grow-1" placeholder="Search warehouses..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <button className="btn btn-primary text-nowrap" onClick={() => setShowWarehouseForm((visible) => !visible)} type="button">
              <i className="bi bi-plus-lg me-2"></i>{showWarehouseForm ? "Cancel" : "Add warehouse"}
            </button>
          </div>
          {showWarehouseForm && (
            <form className="card border-0 shadow-sm mb-3" onSubmit={async (event) => {
              event.preventDefault();
              setMutationError("");
              setMutationLoading(true);
              try {
                const formData = new FormData(event.currentTarget);
                await api.warehouses.create({
                  name: formData.get("name"),
                  location: formData.get("location"),
                  capacity: Number(formData.get("capacity")),
                  assignedManager: formData.get("assignedManager") || null,
                  reason: formData.get("reason"),
                });
                setShowWarehouseForm(false);
                reload();
              } catch (requestError) {
                setMutationError(requestError.message);
              } finally {
                setMutationLoading(false);
              }
            }}>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-md-4"><label className="form-label">Name</label><input className="form-control" name="name" required maxLength="120" /></div>
                  <div className="col-md-4"><label className="form-label">Location</label><input className="form-control" name="location" required maxLength="240" /></div>
                  <div className="col-md-4"><label className="form-label">Capacity</label><input className="form-control" name="capacity" type="number" min="0" required /></div>
                  <div className="col-md-6"><label className="form-label">Assigned Warehouse Manager</label><select className="form-select" name="assignedManager" defaultValue=""><option value="">Unassigned</option>{managers.map((manager) => <option key={manager.id || manager._id} value={manager.id || manager._id}>{manager.name} ({manager.email})</option>)}</select></div>
                  <div className="col-12"><label className="form-label">Reason</label><input className="form-control" name="reason" required maxLength="500" /></div>
                </div>
                {mutationError && <div className="alert alert-danger mt-3">{mutationError}</div>}
                <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Saving…" : "Save warehouse"}</button>
              </div>
            </form>
          )}
          {mutationError && !showWarehouseForm && <div className="alert alert-danger">{mutationError}</div>}
          <DataTable
            columns={["Warehouse ID", "Warehouse", "Location", "Capacity", "Assigned Manager", "Status"]}
            rows={filtered}
            emptyMessage={search ? "No warehouses match your search." : "No warehouses have been created yet."}
            actions={(row) => (
              <div className="d-flex flex-column gap-2">
              <select className="form-select form-select-sm" aria-label={`Assign manager for ${row.name}`} value={row.assignedManagerId} disabled={mutationLoading} onChange={async (event) => {
                setMutationError("");
                setMutationLoading(true);
                try {
                  await api.warehouses.update(row.id, { assignedManager: event.target.value || null, reason: "Warehouse manager assignment updated" });
                  reload();
                } catch (requestError) {
                  setMutationError(requestError.message);
                } finally {
                  setMutationLoading(false);
                }
              }}>
                <option value="">Unassigned</option>
                {managers.map((manager) => <option key={manager.id || manager._id} value={manager.id || manager._id}>{manager.name}</option>)}
              </select>
              <button className="btn btn-outline-secondary btn-sm" disabled={mutationLoading} onClick={async () => {
                setMutationError("");
                setMutationLoading(true);
                try {
                  const operationalStatus = row.status === "Active" ? "Inactive" : "Active";
                  await api.warehouses.update(row.id, { operationalStatus, reason: `Status changed to ${operationalStatus}` });
                  reload();
                } catch (requestError) {
                  setMutationError(requestError.message);
                } finally {
                  setMutationLoading(false);
                }
              }} type="button">Toggle status</button>
              <button className="btn btn-outline-danger btn-sm" disabled={mutationLoading} onClick={async () => {
                if (!window.confirm(`Delete warehouse "${row.name}"?`)) return;
                const reason = window.prompt("Reason for deleting this warehouse:");
                if (!reason?.trim()) return;
                setMutationError("");
                setMutationNotice("");
                setMutationLoading(true);
                try {
                  await api.warehouses.remove(row.id, { reason });
                  setMutationNotice("Warehouse deleted.");
                  reload();
                } catch (requestError) {
                  setMutationError(requestError.message);
                } finally {
                  setMutationLoading(false);
                }
              }} type="button">Delete</button>
              </div>
            )}
          />
        </ApiLoadState>
      </>
    );
  }

  const records = Array.isArray(data) ? data : [];
  if (section === "inventory") {
    const warehouses = Array.isArray(inventoryWarehouseData) ? inventoryWarehouseData : [];
    const rows = records.map((item) => ({
      id: item._id,
      SKU: item.SKU,
      productName: item.productName,
      warehouse: item.warehouseId?.name || "Not assigned",
      recordedQuantity: item.recordedQuantity,
      reservedQuantity: item.reservedQuantity,
      damagedQuantity: item.damagedQuantity,
      physicalVerifiedQuantity: item.physicalVerifiedQuantity ?? "Not verified",
      usableQuantity: item.usableQuantity,
      verificationStatus: item.verificationStatus,
    }));
    return <ApiLoadState loading={loading || inventoryWarehousesLoading} error={error || inventoryWarehousesError} onRetry={error ? reload : reloadInventoryWarehouses}>
      {mutationError && <div className="alert alert-danger">{mutationError}</div>}
      {mutationNotice && <div className="alert alert-success" role="status">{mutationNotice}</div>}
      <button className="btn btn-primary mb-3" type="button" onClick={() => setShowInventoryForm((visible) => !visible)}>
        {showInventoryForm ? "Cancel" : "Add inventory record"}
      </button>
      {showInventoryForm && <form className="card border-0 shadow-sm mb-3" onSubmit={async (event) => {
        event.preventDefault();
        setMutationError("");
        setMutationNotice("");
        setMutationLoading(true);
        try {
          const form = event.currentTarget;
          const values = new FormData(form);
          await api.inventory.create({
            SKU: values.get("SKU"),
            productName: values.get("productName"),
            warehouseId: values.get("warehouseId"),
            recordedQuantity: Number(values.get("recordedQuantity")),
            reservedQuantity: Number(values.get("reservedQuantity")),
            damagedQuantity: Number(values.get("damagedQuantity")),
            reason: values.get("reason"),
          });
          form.reset();
          setShowInventoryForm(false);
          setMutationNotice("Inventory record created.");
          reload();
        } catch (requestError) {
          setMutationError(requestError.message);
        } finally {
          setMutationLoading(false);
        }
      }}>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-3"><label className="form-label">SKU</label><input className="form-control" name="SKU" maxLength="80" required /></div>
            <div className="col-md-3"><label className="form-label">Product name</label><input className="form-control" name="productName" maxLength="160" required /></div>
            <div className="col-md-3"><label className="form-label">Warehouse</label><select className="form-select" name="warehouseId" required defaultValue=""><option value="" disabled>Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse._id} value={warehouse._id}>{warehouse.name}</option>)}</select></div>
            <div className="col-md-3"><label className="form-label">Recorded quantity</label><input className="form-control" name="recordedQuantity" type="number" min="0" defaultValue="0" required /></div>
            <div className="col-md-3"><label className="form-label">Reserved quantity</label><input className="form-control" name="reservedQuantity" type="number" min="0" defaultValue="0" required /></div>
            <div className="col-md-3"><label className="form-label">Damaged quantity</label><input className="form-control" name="damagedQuantity" type="number" min="0" defaultValue="0" required /></div>
            <div className="col-md-6"><label className="form-label">Reason</label><input className="form-control" name="reason" maxLength="500" required /></div>
          </div>
          <button className="btn btn-primary mt-3" disabled={mutationLoading || warehouses.length === 0} type="submit">{mutationLoading ? "Saving…" : "Create inventory record"}</button>
        </div>
      </form>}
      <DataTable
        columns={["SKU", "Product Name", "Warehouse", "Recorded Quantity", "Reserved Quantity", "Damaged Quantity", "Physical Verified Quantity", "Usable Quantity", "Verification Status"]}
        rows={rows}
        emptyMessage="No inventory records have been created yet."
        actions={(row) => {
          const record = records.find((item) => item._id === row.id);
          if (!record) return null;
          if (editingInventoryId !== row.id) {
            return <button className="btn btn-outline-primary btn-sm" type="button" onClick={() => setEditingInventoryId(row.id)}>Edit quantities</button>;
          }
          return <form className="d-flex flex-column gap-2" onSubmit={async (event) => {
            event.preventDefault();
            setMutationError("");
            setMutationLoading(true);
            try {
              const values = new FormData(event.currentTarget);
              await api.inventory.update(row.id, {
                recordedQuantity: Number(values.get("recordedQuantity")),
                reservedQuantity: Number(values.get("reservedQuantity")),
                damagedQuantity: Number(values.get("damagedQuantity")),
                reason: values.get("reason"),
              });
              setEditingInventoryId("");
              setMutationNotice("Inventory quantities updated.");
              reload();
            } catch (requestError) {
              setMutationError(requestError.message);
            } finally {
              setMutationLoading(false);
            }
          }}>
            <input className="form-control form-control-sm" name="recordedQuantity" type="number" min="0" defaultValue={record.recordedQuantity} aria-label="Recorded quantity" required />
            <input className="form-control form-control-sm" name="reservedQuantity" type="number" min="0" defaultValue={record.reservedQuantity} aria-label="Reserved quantity" required />
            <input className="form-control form-control-sm" name="damagedQuantity" type="number" min="0" defaultValue={record.damagedQuantity} aria-label="Damaged quantity" required />
            <input className="form-control form-control-sm" name="reason" placeholder="Reason" maxLength="500" required />
            <div className="d-flex gap-2">
              <button className="btn btn-primary btn-sm" disabled={mutationLoading} type="submit">Save</button>
              <button className="btn btn-light border btn-sm" type="button" onClick={() => setEditingInventoryId("")}>Cancel</button>
            </div>
          </form>;
        }}
      />
    </ApiLoadState>;
  }
  if (section === "orders") {
    const rows = records.map((order) => ({
      id: order._id,
      orderId: order.orderId,
      customer: order.customerId?.name || order.customerId || "—",
      product: order.productName,
      quantity: order.quantity,
      warehouse: order.assignedWarehouse?.name || "Not allocated",
      deliveryStatus: order.deliveryStatus,
    }));
    return <ApiLoadState loading={loading} error={error} onRetry={reload}>
      <DataTable columns={["Order ID", "Customer", "Product", "Quantity", "Warehouse", "Delivery Status"]} rows={rows} emptyMessage="No orders have been placed." />
    </ApiLoadState>;
  }
  if (section === "roads") {
    const rows = records.map((road) => ({ ...road, id: road._id }));
    return <ApiLoadState loading={loading} error={error} onRetry={reload}>
      {mutationError && <div className="alert alert-danger">{mutationError}</div>}
      {mutationNotice && <div className="alert alert-success" role="status">{mutationNotice}</div>}
      <button className="btn btn-primary mb-3" type="button" onClick={() => setShowRoadForm((visible) => !visible)}>
        {showRoadForm ? "Cancel" : "Add road connection"}
      </button>
      {showRoadForm && <form className="card border-0 shadow-sm mb-3" onSubmit={async (event) => {
        event.preventDefault();
        setMutationError("");
        setMutationNotice("");
        setMutationLoading(true);
        try {
          const form = event.currentTarget;
          const values = new FormData(form);
          await api.roads.create({
            source: values.get("source"),
            destination: values.get("destination"),
            distance: Number(values.get("distance")),
            ...(values.get("travelWeight") ? { travelWeight: Number(values.get("travelWeight")) } : {}),
            status: values.get("status"),
            reason: values.get("reason"),
          });
          form.reset();
          setShowRoadForm(false);
          setMutationNotice("Road connection created.");
          reload();
        } catch (requestError) {
          setMutationError(requestError.message);
        } finally {
          setMutationLoading(false);
        }
      }}>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-3"><label className="form-label">Source</label><input className="form-control" name="source" maxLength="160" required /></div>
            <div className="col-md-3"><label className="form-label">Destination</label><input className="form-control" name="destination" maxLength="160" required /></div>
            <div className="col-md-2"><label className="form-label">Distance</label><input className="form-control" name="distance" type="number" min="0" required /></div>
            <div className="col-md-2"><label className="form-label">Travel weight</label><input className="form-control" name="travelWeight" type="number" min="0" /></div>
            <div className="col-md-2"><label className="form-label">Status</label><select className="form-select" name="status"><option>Available</option><option>Blocked</option></select></div>
            <div className="col-12"><label className="form-label">Reason</label><input className="form-control" name="reason" maxLength="500" required /></div>
          </div>
          <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Saving…" : "Create road connection"}</button>
        </div>
      </form>}
      <DataTable columns={["Road ID", "Source", "Destination", "Distance", "Travel Weight", "Status"]} rows={rows} emptyMessage="No road connections have been created yet." actions={(road) => (
        <div className="d-flex flex-column gap-2">
          <select className="form-select form-select-sm" value={road.status} aria-label={`Update status for ${road.roadId}`} disabled={mutationLoading} onChange={async (event) => {
            setMutationError("");
            setMutationLoading(true);
            try {
              await api.roads.update(road.id, { status: event.target.value, reason: `Road status changed to ${event.target.value}` });
              reload();
            } catch (requestError) {
              setMutationError(requestError.message);
            } finally {
              setMutationLoading(false);
            }
          }}>
            {["Available", "Blocked"].map((status) => <option key={status}>{status}</option>)}
          </select>
          <button className="btn btn-outline-danger btn-sm" disabled={mutationLoading} type="button" onClick={async () => {
            if (!window.confirm(`Delete road connection "${road.roadId}"?`)) return;
            const reason = window.prompt("Reason for deleting this road connection:");
            if (!reason?.trim()) return;
            setMutationError("");
            setMutationNotice("");
            setMutationLoading(true);
            try {
              await api.roads.remove(road.id, { reason });
              setMutationNotice("Road connection deleted.");
              reload();
            } catch (requestError) {
              setMutationError(requestError.message);
            } finally {
              setMutationLoading(false);
            }
          }}>Delete</button>
        </div>
      )} />
    </ApiLoadState>;
  }
  if (section === "users") {
    const rows = records.map((user) => ({ ...user, id: user.id || user._id }));
    return <ApiLoadState loading={loading} error={error} onRetry={reload}>
      {mutationError && <div className="alert alert-danger">{mutationError}</div>}
      {mutationNotice && <div className="alert alert-success" role="status">{mutationNotice}</div>}
      <div className="mb-3">
        <button className="btn btn-outline-primary me-2" onClick={() => setShowManagedUserForm((visible) => !visible)} type="button">
          {showManagedUserForm ? "Cancel" : "Create Warehouse Manager or Customer"}
        </button>
        <button className="btn btn-primary" onClick={() => setShowAdminForm((visible) => !visible)} type="button">
          {showAdminForm ? "Cancel" : "Create Admin account"}
        </button>
      </div>
      {showManagedUserForm && (
        <form className="card border-0 shadow-sm mb-3" onSubmit={async (event) => {
          event.preventDefault();
          setMutationError("");
          setMutationNotice("");
          setMutationLoading(true);
          try {
            const form = event.currentTarget;
            const values = new FormData(form);
            await api.users.create({
              name: values.get("name"),
              email: values.get("email"),
              password: values.get("password"),
              role: values.get("role"),
            });
            form.reset();
            setShowManagedUserForm(false);
            setMutationNotice("User account created.");
            reload();
          } catch (requestError) {
            setMutationError(requestError.message);
          } finally {
            setMutationLoading(false);
          }
        }}>
          <div className="card-body">
            <h2 className="h6 fw-bold">Create an account</h2>
            <div className="row g-3">
              <div className="col-md-3"><label className="form-label">Name</label><input className="form-control" name="name" minLength="2" maxLength="80" required /></div>
              <div className="col-md-3"><label className="form-label">Email</label><input className="form-control" name="email" type="email" maxLength="254" required /></div>
              <div className="col-md-3"><label className="form-label">Temporary password</label><input className="form-control" name="password" type="password" minLength="8" maxLength="128" autoComplete="new-password" required /></div>
              <div className="col-md-3"><label className="form-label">Role</label><select className="form-select" name="role"><option>Warehouse Manager</option><option>Customer</option></select></div>
            </div>
            <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Creating…" : "Create account"}</button>
          </div>
        </form>
      )}
      {showAdminForm && (
        <form className="card border-0 shadow-sm mb-3" onSubmit={async (event) => {
          event.preventDefault();
          setMutationError("");
          setMutationNotice("");
          setMutationLoading(true);
          try {
            const form = event.currentTarget;
            const formData = new FormData(form);
            await api.users.createAdmin({
              name: formData.get("name"),
              email: formData.get("email"),
              password: formData.get("password"),
            });
            form.reset();
            setShowAdminForm(false);
            setMutationNotice("Admin account created.");
            reload();
          } catch (requestError) {
            setMutationError(requestError.message);
          } finally {
            setMutationLoading(false);
          }
        }}>
          <div className="card-body">
            <h2 className="h6 fw-bold">Add an administrator</h2>
            <div className="row g-3">
              <div className="col-md-4"><label className="form-label" htmlFor="admin-name">Name</label><input id="admin-name" name="name" className="form-control" minLength="2" maxLength="80" required /></div>
              <div className="col-md-4"><label className="form-label" htmlFor="admin-email">Email</label><input id="admin-email" name="email" type="email" className="form-control" maxLength="254" required /></div>
              <div className="col-md-4"><label className="form-label" htmlFor="admin-password">Temporary password</label><input id="admin-password" name="password" type="password" className="form-control" minLength="12" maxLength="128" autoComplete="new-password" required /><div className="form-text">At least 12 characters. Share it securely with the new administrator.</div></div>
            </div>
            <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Creating…" : "Create Admin"}</button>
          </div>
        </form>
      )}
      <DataTable columns={["Name", "Email", "Role", "Account Status"]} rows={rows} emptyMessage="No user accounts found." actions={(user) => (
        <button className="btn btn-outline-secondary btn-sm" disabled={mutationLoading} onClick={async () => {
          setMutationError("");
          setMutationLoading(true);
          try {
            const accountStatus = user.accountStatus === "Active" ? "Suspended" : "Active";
            await api.users.update(user.id, { accountStatus });
            reload();
          } catch (requestError) {
            setMutationError(requestError.message);
          } finally {
            setMutationLoading(false);
          }
        }} type="button">{user.accountStatus === "Active" ? "Suspend" : "Activate"}</button>
      )} />
    </ApiLoadState>;
  }
  if (section === "issues") {
    const rows = records.map((issue) => ({
      ...issue,
      id: issue._id,
      issueId: issue.issueId,
      order: issue.linkedOrderId?.orderId || "—",
      warehouse: issue.linkedWarehouseId?.name || "—",
      assigned: issue.assignedTo?.name || "Unassigned",
    }));
    const warehouses = Array.isArray(issueWarehouseData) ? issueWarehouseData : [];
    return <ApiLoadState loading={loading || issueWarehousesLoading} error={error || issueWarehousesError} onRetry={error ? reload : reloadIssueWarehouses}>
      <DataTable columns={["Issue ID", "Type", "Order", "Warehouse", "Linked SKU", "Assigned", "Status"]} rows={rows} emptyMessage="No issues have been reported." actions={(issue) => (
        <select className="form-select form-select-sm" value={issue.status} aria-label={`Update status for ${issue.issueId}`} disabled={mutationLoading} onChange={async (event) => {
          setMutationError("");
          setMutationLoading(true);
          try {
            await api.issues.update(issue._id, { status: event.target.value, action: "Issue status updated" });
            reload();
          } catch (requestError) {
            setMutationError(requestError.message);
          } finally {
            setMutationLoading(false);
          }
        }}>
          {["Open", "In progress", "Resolved", "Closed"].map((status) => <option key={status}>{status}</option>)}
        </select>
      )} />
      {mutationError && <div className="alert alert-danger mt-3">{mutationError}</div>}
      {mutationNotice && <div className="alert alert-success mt-3" role="status">{mutationNotice}</div>}
      <button className="btn btn-primary mt-3" type="button" onClick={() => setShowIssueForm((visible) => !visible)}>
        {showIssueForm ? "Cancel" : "Report an issue"}
      </button>
      {showIssueForm && <form className="card border-0 shadow-sm mt-3" onSubmit={async (event) => {
        event.preventDefault();
        setMutationError("");
        setMutationNotice("");
        setMutationLoading(true);
        try {
          const form = event.currentTarget;
          const values = new FormData(form);
          await api.issues.create({
            type: values.get("type"),
            linkedWarehouseId: values.get("linkedWarehouseId") || undefined,
            linkedSKU: values.get("linkedSKU") || undefined,
            description: values.get("description"),
          });
          form.reset();
          setShowIssueForm(false);
          setMutationNotice("Issue report submitted.");
          reload();
        } catch (requestError) {
          setMutationError(requestError.message);
        } finally {
          setMutationLoading(false);
        }
      }}>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4"><label className="form-label">Issue type</label><select className="form-select" name="type"><option>Inventory</option><option>Delivery</option><option>Maintenance</option><option>Support</option></select></div>
            <div className="col-md-4"><label className="form-label">Warehouse</label><select className="form-select" name="linkedWarehouseId" defaultValue=""><option value="">Not linked</option>{warehouses.map((warehouse) => <option key={warehouse._id} value={warehouse._id}>{warehouse.name}</option>)}</select></div>
            <div className="col-md-4"><label className="form-label">SKU (optional)</label><input className="form-control" name="linkedSKU" maxLength="80" /></div>
            <div className="col-12"><label className="form-label">Description</label><textarea className="form-control" name="description" rows="3" maxLength="2000" required /></div>
          </div>
          <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Submitting…" : "Submit issue"}</button>
        </div>
      </form>}
    </ApiLoadState>;
  }
  if (section === "audit") {
    const rows = records.map((event) => ({
      ...event,
      id: event.id || event._id,
      actor: event.actor?.name || "Unknown user",
      relatedRecord: `${event.entityType}: ${event.entityId}`,
      timestamp: event.timestamp ? new Date(event.timestamp).toLocaleString() : "—",
    }));
    return <ApiLoadState loading={loading} error={error} onRetry={reload}>
      <DataTable columns={["Timestamp", "Actor", "Action", "Related Record", "Reason"]} rows={rows} emptyMessage="No audit events have been recorded." />
    </ApiLoadState>;
  }

  return <div className="alert alert-light border">This view is not available.</div>;
}

function WarehouseWorkspace({ section }) {
  const { data, loading, error, reload } = useApiResource(warehouseLoaders[section] || null);
  const { data: warehouseData, loading: warehousesLoading, error: warehousesError, reload: reloadWarehouses } =
    useApiResource(["orders", "issues"].includes(section) ? api.warehouses.list : null);
  const [notice, setNotice] = useState("");
  const [physical, setPhysical] = useState("");
  const [verificationInventoryId, setVerificationInventoryId] = useState("");
  const [verificationReason, setVerificationReason] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [mutationLoading, setMutationLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);

  if (section === "overview") {
    const overview = data || {};
    const inventory = Array.isArray(overview.inventory) ? overview.inventory : [];
    const warehouses = Array.isArray(overview.warehouses) ? overview.warehouses : [];
    const orders = Array.isArray(overview.orders) ? overview.orders : [];
    const issues = Array.isArray(overview.issues) ? overview.issues : [];
    const audit = Array.isArray(overview.audit) ? overview.audit : [];
    const pendingOrders = orders.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.deliveryStatus));
    const openIssues = issues.filter((issue) => !["Resolved", "Closed"].includes(issue.status));
    const reliability = Object.entries(inventory.reduce((counts, item) => {
      const classification = item.verificationStatus || "Unverified";
      counts[classification] = (counts[classification] || 0) + 1;
      return counts;
    }, {})).map(([classification, count]) => ({ classification, count }));
    const recentActivities = audit.slice(0, 8).map((event) => ({
      id: event.id || event._id,
      activity: event.action,
      relatedRecord: `${event.entityType}: ${event.entityId}`,
      time: event.timestamp ? new Date(event.timestamp).toLocaleString() : "—",
      status: event.updatedValue?.deliveryStatus || event.updatedValue?.verificationStatus || "Recorded",
    }));
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        <div className="card border-0 shadow-sm mb-4"><div className="card-body">
          <h3 className="h6 fw-bold">Assigned warehouses</h3>
          {warehouses.length === 0
            ? <p className="text-secondary mb-0">No warehouses are assigned to your account. Contact an Admin to assign one.</p>
            : <DataTable columns={["Warehouse", "Location", "Operational Status"]} rows={warehouses.map((warehouse) => ({
              id: warehouse._id,
              warehouse: warehouse.name,
              location: warehouse.location,
              operationalStatus: warehouse.operationalStatus,
            }))} emptyMessage="No assigned warehouses." />}
        </div></div>
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Inventory Records" value={inventory.length} icon="bi-box-seam" note="Assigned locations" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Available Stock" value={inventory.reduce((total, item) => total + Number(item.usableQuantity || 0), 0).toLocaleString()} icon="bi-boxes" note="Verified usable units" color="success" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Reserved Stock" value={inventory.reduce((total, item) => total + Number(item.reservedQuantity || 0), 0).toLocaleString()} icon="bi-lock" note="Units reserved" color="info" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Damaged Stock" value={inventory.reduce((total, item) => total + Number(item.damagedQuantity || 0), 0).toLocaleString()} icon="bi-bandaid" note="Units excluded from usable stock" color="danger" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Pending Orders" value={pendingOrders.length} icon="bi-receipt" note="Not yet delivered" color="warning" /></div>
          <div className="col-12 col-md-6 col-xl-3"><StatCard title="Open Issues" value={openIssues.length} icon="bi-exclamation-diamond" note="Require review" color="danger" /></div>
        </div>
        <div className="row g-3 mb-4">
          <div className="col-12 col-xl-5">
            <section className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <h3 className="h6 fw-bold">Inventory Reliability Summary</h3>
                <DataTable columns={["Classification", "Records"]} rows={reliability} emptyMessage="No inventory records available." />
              </div>
            </section>
          </div>
          <div className="col-12 col-xl-7">
            <section className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <h3 className="h6 fw-bold">Alerts &amp; Notifications</h3>
                <p className="small text-secondary">Notification delivery is not available in the backend. Open operational issues are shown below.</p>
                {openIssues.length === 0
                  ? <p className="text-secondary mb-0">No open issues.</p>
                  : openIssues.map((issue) => (
                    <div className="d-flex flex-wrap justify-content-between gap-2 border-bottom py-2" key={issue._id}>
                      <span>{issue.type}: {issue.description}<small className="d-block text-secondary">{issue.issueId}</small></span>
                      <StatusBadge value={issue.status} />
                    </div>
                  ))}
              </div>
            </section>
          </div>
        </div>
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body">
            <h3 className="h6 fw-bold">Recent Audit Activities</h3>
            <DataTable columns={["Activity", "Related Record", "Time", "Status"]} rows={recentActivities} emptyMessage="No audit activities are available." />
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
      </ApiLoadState>
    );
  }

  if (section === "verification") {
    const records = Array.isArray(data) ? data : [];
    const selectedRecord = records.find((item) => item._id === verificationInventoryId) || records[0];
    const discrepancy = physical === "" || !selectedRecord
      ? null
      : Number(physical) - selectedRecord.recordedQuantity;
    return (
      <>
        <ApiLoadState loading={loading} error={error} onRetry={reload}>
          {records.length === 0 ? <div className="alert alert-light border">No inventory records are available for verification.</div> : (
            <>
              <form className="card border-0 shadow-sm mb-4" onSubmit={async (event) => {
                event.preventDefault();
                if (!selectedRecord) return;
                setMutationError("");
                setNotice("");
                setMutationLoading(true);
                try {
                  const result = await api.inventory.verify({
                    inventoryId: selectedRecord._id,
                    physicalQuantity: Number(physical),
                    reason: verificationReason,
                  });
                  setNotice(`Verification saved. Discrepancy: ${result.discrepancy}.`);
                  setPhysical("");
                  setVerificationReason("");
                  reload();
                } catch (requestError) {
                  setMutationError(requestError.message);
                } finally {
                  setMutationLoading(false);
                }
              }}>
                <div className="card-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label" htmlFor="verification-record">Product / warehouse</label>
                      <select id="verification-record" className="form-select" value={selectedRecord?._id || ""} onChange={(event) => { setVerificationInventoryId(event.target.value); setPhysical(""); }}>
                        {records.map((item) => <option key={item._id} value={item._id}>{item.SKU} · {item.productName} · {item.warehouseId?.name || "Warehouse"}</option>)}
                      </select>
                    </div>
                    <div className="col-md-3"><label className="form-label">Recorded quantity</label><input className="form-control" value={selectedRecord?.recordedQuantity ?? ""} readOnly /></div>
                    <div className="col-md-3"><label className="form-label" htmlFor="physical-quantity">Physical quantity</label><input id="physical-quantity" className="form-control" type="number" min="0" value={physical} onChange={(event) => setPhysical(event.target.value)} required /></div>
                    <div className="col-12"><label className="form-label" htmlFor="verification-reason">Reason</label><input id="verification-reason" className="form-control" value={verificationReason} onChange={(event) => setVerificationReason(event.target.value)} maxLength="500" required /></div>
                  </div>
                  <div className="mt-3 d-flex flex-wrap gap-3 align-items-center">
                    {discrepancy !== null && <span><strong>Discrepancy:</strong> {discrepancy > 0 ? "+" : ""}{discrepancy}</span>}
                    <button className="btn btn-primary ms-md-auto" disabled={mutationLoading} type="submit">{mutationLoading ? "Saving…" : "Submit verification"}</button>
                  </div>
                  {mutationError && <div className="alert alert-danger mt-3 mb-0">{mutationError}</div>}
                  {notice && <div className="alert alert-success mt-3 mb-0">{notice}</div>}
                </div>
              </form>
              <DataTable columns={["Verified At", "Recorded Quantity", "Physical Quantity", "Discrepancy", "Reason"]} rows={(selectedRecord?.discrepancyHistory || []).map((item, index) => ({ ...item, id: `${selectedRecord._id}-${index}` }))} emptyMessage="No previous verification records." />
            </>
          )}
        </ApiLoadState>
      </>
    );
  }

  if (section === "reliability") {
    const inventory = Array.isArray(data?.inventory) ? data.inventory : [];
    const issues = Array.isArray(data?.issues) ? data.issues : [];
    const rows = inventory.map((item) => ({
      id: item._id,
      SKU: item.SKU,
      product: item.productName,
      warehouse: item.warehouseId?.name || "—",
      classification: item.verificationStatus || "Unverified",
      recordedQuantity: item.recordedQuantity,
      verifiedQuantity: item.physicalVerifiedQuantity ?? "Not verified",
      lastVerified: item.lastVerifiedAt ? new Date(item.lastVerifiedAt).toLocaleString() : "Never",
      openIssues: issues.filter((issue) =>
        !["Resolved", "Closed"].includes(issue.status) &&
        (issue.linkedSKU === item.SKU || issue.linkedWarehouseId?._id === item.warehouseId?._id)
      ).length,
    }));
    return <ApiLoadState loading={loading} error={error} onRetry={reload}>
      <DataTable columns={["SKU", "Product", "Warehouse", "Classification", "Recorded Quantity", "Verified Quantity", "Last Verified", "Open Issues"]} rows={rows} emptyMessage="No inventory records available." />
    </ApiLoadState>;
  }

  if (section === "orders") {
    const orders = Array.isArray(data) ? data : [];
    const warehouses = Array.isArray(warehouseData) ? warehouseData.filter((item) => item.operationalStatus !== "Inactive") : [];
    const nextStatus = {
      ORDER_PLACED: "WAREHOUSE_ALLOCATED",
      WAREHOUSE_ALLOCATED: "PROCESSING",
      PROCESSING: "DISPATCHED",
      DISPATCHED: "IN_TRANSIT",
      IN_TRANSIT: "DELIVERED",
    };
    const rows = orders.map((order) => ({
      ...order,
      id: order._id,
      product: order.productName,
      warehouse: order.assignedWarehouse?.name || "Unassigned",
    }));
    return (
      <>
        <ApiLoadState loading={loading || warehousesLoading} error={error || warehousesError} onRetry={error ? reload : reloadWarehouses}>
          {mutationError && <div className="alert alert-danger">{mutationError}</div>}
          <DataTable
            columns={["Order ID", "Product", "SKU", "Quantity", "Warehouse", "Allocation Status", "Processing Status", "Delivery Status"]}
            rows={rows}
            emptyMessage="No customer orders are waiting for warehouse processing."
            actions={(order) => {
              const next = nextStatus[order.deliveryStatus];
              return next ? (
                <form className="d-flex flex-column gap-2" onSubmit={async (event) => {
                  event.preventDefault();
                  setMutationError("");
                  setMutationLoading(true);
                  try {
                    const formData = new FormData(event.currentTarget);
                    await api.orders.updateStatus(order.orderId, {
                      deliveryStatus: next,
                      remarks: "Warehouse status update",
                      ...(next === "WAREHOUSE_ALLOCATED" ? { assignedWarehouseId: formData.get("assignedWarehouseId") } : {}),
                    });
                    reload();
                  } catch (requestError) {
                    setMutationError(requestError.message);
                  } finally {
                    setMutationLoading(false);
                  }
                }}>
                  {next === "WAREHOUSE_ALLOCATED" && (
                    <select className="form-select form-select-sm" name="assignedWarehouseId" aria-label={`Assign warehouse for ${order.orderId}`} defaultValue="" required>
                      <option value="" disabled>Select warehouse</option>
                      {warehouses.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                    </select>
                  )}
                  <button className="btn btn-outline-primary btn-sm text-nowrap" disabled={mutationLoading} type="submit">
                    {mutationLoading ? "Saving…" : `Advance to ${next.replaceAll("_", " ")}`}
                  </button>
                </form>
              ) : <StatusBadge value={order.deliveryStatus} />;
            }}
          />
        </ApiLoadState>
      </>
    );
  }

  if (section === "issues") {
    const issues = Array.isArray(data) ? data : [];
    const warehouses = Array.isArray(warehouseData) ? warehouseData : [];
    const rows = issues.map((issue) => ({
      ...issue,
      id: issue._id,
      order: issue.linkedOrderId?.orderId || "—",
      warehouse: issue.linkedWarehouseId?.name || "—",
      assignee: issue.assignedTo?.name || "Unassigned",
    }));
    return <ApiLoadState loading={loading || warehousesLoading} error={error || warehousesError} onRetry={() => { reload(); reloadWarehouses(); }}>
      {mutationError && <div className="alert alert-danger">{mutationError}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      <form className="card border-0 shadow-sm mb-3" onSubmit={async (event) => {
        event.preventDefault();
        setMutationError("");
        setNotice("");
        setMutationLoading(true);
        try {
          const form = event.currentTarget;
          const values = new FormData(form);
          await api.issues.create({
            type: values.get("type"),
            linkedWarehouseId: values.get("linkedWarehouseId") || undefined,
            linkedSKU: values.get("linkedSKU") || undefined,
            description: values.get("description"),
          });
          form.reset();
          setNotice("Issue report submitted.");
          reload();
        } catch (requestError) {
          setMutationError(requestError.message);
        } finally {
          setMutationLoading(false);
        }
      }}>
        <div className="card-body">
          <h3 className="h6 fw-bold">Report a warehouse issue</h3>
          <div className="row g-3">
            <div className="col-md-4"><label className="form-label">Issue type</label><select className="form-select" name="type"><option>Inventory</option><option>Delivery</option><option>Maintenance</option><option>Support</option></select></div>
            <div className="col-md-4"><label className="form-label">Assigned warehouse</label><select className="form-select" name="linkedWarehouseId" defaultValue=""><option value="">Not linked</option>{warehouses.map((warehouse) => <option key={warehouse._id} value={warehouse._id}>{warehouse.name}</option>)}</select></div>
            <div className="col-md-4"><label className="form-label">SKU (optional)</label><input className="form-control" name="linkedSKU" maxLength="80" /></div>
            <div className="col-12"><label className="form-label">Description</label><textarea className="form-control" name="description" rows="3" maxLength="2000" required /></div>
          </div>
          <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Submitting…" : "Submit issue"}</button>
        </div>
      </form>
      <DataTable columns={["Issue ID", "Type", "Order", "Warehouse", "Linked SKU", "Assigned", "Status"]} rows={rows} emptyMessage="No operational issues have been reported." actions={(issue) => (
        <select className="form-select form-select-sm" value={issue.status} aria-label={`Update status for ${issue.issueId}`} disabled={mutationLoading} onChange={async (event) => {
          setMutationError("");
          setMutationLoading(true);
          try {
            await api.issues.update(issue._id, { status: event.target.value, action: "Issue status updated" });
            reload();
          } catch (requestError) {
            setMutationError(requestError.message);
          } finally {
            setMutationLoading(false);
          }
        }}>
          {["Open", "In progress", "Resolved", "Closed"].map((status) => <option key={status}>{status}</option>)}
        </select>
      )} />
    </ApiLoadState>;
  }

  if (section === "audit") {
    const events = Array.isArray(data) ? data : [];
    const rows = events.map((event) => ({
      ...event,
      id: event.id || event._id,
      actor: event.actor?.name || "Unknown user",
      relatedRecord: `${event.entityType}: ${event.entityId}`,
      timestamp: event.timestamp ? new Date(event.timestamp).toLocaleString() : "—",
    }));
    return <ApiLoadState loading={loading} error={error} onRetry={reload}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <span className="small text-secondary">Hash values are never sent to this page.</span>
        <button className="btn btn-outline-primary btn-sm" disabled={mutationLoading} onClick={async () => {
          setMutationError("");
          setMutationLoading(true);
          try {
            setVerificationResult(await api.audit.verify());
          } catch (requestError) {
            setMutationError(requestError.message);
          } finally {
            setMutationLoading(false);
          }
        }} type="button">{mutationLoading ? "Verifying…" : "Verify audit integrity"}</button>
      </div>
      {mutationError && <div className="alert alert-danger">{mutationError}</div>}
      {verificationResult && <div className={`alert ${verificationResult.valid ? "alert-success" : "alert-danger"}`} role="status">
        {verificationResult.integrityStatus}: {verificationResult.checkedCount} events checked.
        {verificationResult.tamperingDetected && " Audit changes were detected; notify an administrator."}
      </div>}
      <DataTable columns={["Timestamp", "Actor", "Action", "Related Record", "Reason"]} rows={rows} emptyMessage="No audit events have been recorded." />
    </ApiLoadState>;
  }

  if (["forecast", "anomalies", "simulation", "allocation", "routes"].includes(section)) {
    const featureNames = {
      forecast: "Demand forecasting",
      anomalies: "Inventory anomaly detection",
      simulation: "Disruption simulation",
      allocation: "Alternative warehouse allocation",
      routes: "Route optimization",
    };
    return <div className="alert alert-info" role="status">
      <h3 className="h6 fw-bold">{featureNames[section]}</h3>
      <p className="mb-0">This feature is unavailable because the backend does not provide a corresponding endpoint. No simulated or estimated results are shown.</p>
    </div>;
  }

  return <div className="alert alert-light border">This view is not available.</div>;
}

function CustomerWorkspace({ section }) {
  const { data: customerData, loading, error, reload } = useApiResource(customerLoaders[section] || null);
  const { data: supportOrdersData, loading: supportOrdersLoading, error: supportOrdersError, reload: reloadSupportOrders } =
    useApiResource(section === "support" ? api.orders.list : null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [orderStatus, setOrderStatus] = useState("All");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [trackingOrderId, setTrackingOrderId] = useState("");
  const [trackingData, setTrackingData] = useState(null);
  const [trackingError, setTrackingError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [mutationLoading, setMutationLoading] = useState(false);
  const trackingRequest = useRef(0);
  const getOrderStatus = (order) => order.orderStatus || order.status || "Unknown";
  const catalogRecords = Array.isArray(customerData) ? customerData : [];
  const products = catalogRecords.map((item) => ({
    sku: item.SKU,
    name: item.productName,
    availability: item.availableForOrdering ? "Available" : "Unavailable",
    availableQuantity: Number(item.availableQuantity) || 0,
  })).filter((item) => `${item.name} ${item.sku}`.toLowerCase().includes(search.toLowerCase()));
  const serverOrders = section === "orders" && Array.isArray(customerData)
    ? customerData.map((item) => ({
      ...item,
      id: item._id,
      orderId: item.orderId,
      product: item.productName,
      orderDate: item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—",
      assignedWarehouse: item.assignedWarehouse?.name || "Not allocated",
      status: item.deliveryStatus,
      orderStatus: item.processingStatus,
    }))
    : [];
  const orders = section === "orders" ? serverOrders : [];
  const filteredOrders = orders.filter((order) => {
    const matchesSearch = `${order.orderId} ${order.product} ${order.assignedWarehouse}`
      .toLowerCase().includes(search.toLowerCase());
    const matchesStatus = orderStatus === "All" || getOrderStatus(order) === orderStatus;
    return matchesSearch && matchesStatus;
  });
  const orderStatuses = [...new Set(orders.map(getOrderStatus))];
  const supportOrders = Array.isArray(supportOrdersData) ? supportOrdersData : [];

  async function selectTrackingOrder(orderId) {
    const requestId = trackingRequest.current + 1;
    trackingRequest.current = requestId;
    setTrackingOrderId(orderId);
    setTrackingData(null);
    setTrackingError("");
    if (!orderId) return;
    try {
      const result = await api.orders.tracking(orderId);
      if (trackingRequest.current === requestId) setTrackingData(result);
    } catch (requestError) {
      if (trackingRequest.current === requestId) setTrackingError(requestError.message);
    }
  }

  if (section === "overview") {
    const catalog = Array.isArray(customerData?.catalog) ? customerData.catalog : [];
    const customerOrders = Array.isArray(customerData?.orders) ? customerData.orders : [];
    const activeOrders = customerOrders.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.deliveryStatus));
    const availableProducts = catalog.filter((product) => product.availableForOrdering);
    const recentOrders = customerOrders.slice(0, 5).map((order) => ({
      id: order._id,
      order: order.orderId,
      product: order.productName,
      status: order.processingStatus,
      delivery: order.deliveryStatus,
    }));
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        <div className="card border-0 shadow-sm mb-4"><div className="card-body"><h2 className="h5 fw-bold">Welcome to SupplyChainIQ</h2><p className="text-secondary mb-0">Browse products with verified availability, place orders, and track their progress.</p></div></div>
        <div className="row g-3 mb-4">
          <div className="col-md-4"><StatCard title="Available Products" value={availableProducts.length} icon="bi-grid" note="Products with verified stock" /></div>
          <div className="col-md-4"><StatCard title="Active Orders" value={activeOrders.length} icon="bi-receipt" note="Not yet delivered" /></div>
          <div className="col-md-4"><StatCard title="Order History" value={customerOrders.length} icon="bi-clock-history" note="Orders on your account" /></div>
        </div>
        <div className="alert alert-info" role="status">Notifications are not available because the backend has no notification endpoint.</div>
        <DataTable columns={["Order", "Product", "Status", "Delivery"]} rows={recentOrders} emptyMessage="You have no orders yet." />
      </ApiLoadState>
    );
  }

  if (section === "catalog" || section === "availability") {
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        <div className="mb-3"><input className="form-control" placeholder="Search products or SKU..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="row g-3">{products.map((product) => (
          <div className="col-12 col-md-6 col-xl-3" key={product.sku}><div className="card border-0 shadow-sm h-100"><div className="card-body"><span className="text-secondary small">{product.sku}</span><h3 className="h6 fw-bold mt-1">{product.name}</h3><StatusBadge value={product.availability} /><div className="small text-secondary mt-2">Verified available: {product.availableQuantity} units</div></div></div></div>
        ))}</div>
        {products.length === 0 && <div className="alert alert-light border mt-3">No products match your search, or the catalogue is empty.</div>}
      </ApiLoadState>
    );
  }

  if (section === "place-order") {
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h2 className="h6 fw-bold mb-3">Place an order</h2>
            <form onSubmit={async (event) => {
              event.preventDefault();
              setMutationError("");
              setNotice("");
              setMutationLoading(true);
              try {
                const form = event.currentTarget;
                const formData = new FormData(form);
                const result = await api.orders.create({
                  SKU: formData.get("SKU"),
                  quantity: Number(formData.get("quantity")),
                  deliveryAddress: formData.get("deliveryAddress"),
                });
                setNotice(`Order ${result.data.orderId} was placed.`);
                form.reset();
              } catch (requestError) {
                setMutationError(requestError.message);
              } finally {
                setMutationLoading(false);
              }
            }}>
              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="order-product">Product</label>
                  <select className="form-select" id="order-product" name="SKU" required disabled={products.length === 0}>
                    {products.map((product) => (
                      <option key={product.sku} value={product.sku} disabled={product.availability !== "Available"}>{product.name} ({product.sku}) - {product.availability}</option>
                    ))}
                  </select>
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="order-quantity">Quantity</label>
                  <input className="form-control" id="order-quantity" name="quantity" type="number" min="1" defaultValue="1" required />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="order-address">Delivery address</label>
                  <textarea className="form-control" id="order-address" name="deliveryAddress" rows="3" required></textarea>
                </div>
              </div>
              <button className="btn btn-primary mt-3" type="submit" disabled={mutationLoading || products.every((product) => product.availability !== "Available")}>
                <i className="bi bi-bag-check me-2"></i>{mutationLoading ? "Submitting…" : "Submit order"}
              </button>
            </form>
            {mutationError && <div className="alert alert-danger mt-3 mb-0">{mutationError}</div>}
            {notice && <div className="alert alert-success mt-3 mb-0" role="status">{notice}</div>}
          </div>
        </div>
      </ApiLoadState>
    );
  }

  if (section === "orders") {
    const activeOrders = orders.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.deliveryStatus)).length;
    const deliveredOrders = orders.filter((order) => /delivered/i.test(order.deliveryStatus || getOrderStatus(order))).length;
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-4"><StatCard title="Total Orders" value={orders.length} icon="bi-receipt" note="Orders on your account" /></div>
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
      </ApiLoadState>
    );
  }

  if (section === "tracking") {
    const trackingOrders = Array.isArray(customerData) ? customerData : [];
    const trackingEvents = Array.isArray(trackingData?.trackingHistory) ? trackingData.trackingHistory : [];
    return (
      <ApiLoadState loading={loading} error={error} onRetry={reload}>
        {trackingOrders.length === 0
          ? <div className="alert alert-light border">You have no orders to track.</div>
          : (
            <>
              <div className="mb-3">
                <label className="form-label" htmlFor="tracking-order">Select order</label>
                <select id="tracking-order" className="form-select" value={trackingOrderId} onChange={(event) => selectTrackingOrder(event.target.value)}>
                  <option value="">Choose an order</option>
                  {trackingOrders.map((order) => <option key={order._id} value={order.orderId}>{order.orderId} · {order.productName}</option>)}
                </select>
              </div>
              {trackingError && <div className="alert alert-danger" role="alert">{trackingError}</div>}
              {trackingData && (
                <div className="card border-0 shadow-sm">
                  <div className="card-body">
                    <h2 className="h6 fw-bold">Order {trackingData.orderId}</h2>
                    <p className="small text-secondary">Status milestones are updated by the warehouse team. No live GPS tracking is provided.</p>
                    {trackingEvents.length === 0
                      ? <p className="text-secondary mb-0">No tracking updates have been recorded.</p>
                      : <ol className="list-group list-group-flush">
                        {trackingEvents.map((event, index) => (
                          <li className="list-group-item d-flex align-items-start gap-3" key={`${event.status}-${event.timestamp}-${index}`}>
                            <i className="bi bi-check-circle-fill text-success mt-1" aria-hidden="true"></i>
                            <span><strong>{event.status.replaceAll("_", " ")}</strong><small className="d-block text-secondary">{new Date(event.timestamp).toLocaleString()} · {event.updatedBy?.name || "Operations"}{event.remarks ? ` · ${event.remarks}` : ""}</small></span>
                          </li>
                        ))}
                      </ol>}
                  </div>
                </div>
              )}
            </>
          )}
      </ApiLoadState>
    );
  }

  if (section === "notifications") {
    return <div className="alert alert-info" role="status">Notifications are unavailable because the backend does not provide a notification endpoint.</div>;
  }

  if (section === "support") {
    const reportedIssues = Array.isArray(customerData) ? customerData : [];
    return (
      <>
        <ApiLoadState loading={loading || supportOrdersLoading} error={error || supportOrdersError} onRetry={() => { reload(); reloadSupportOrders(); }}>
          <div className="card border-0 shadow-sm mb-4"><div className="card-body">
            <h2 className="h6 fw-bold">Report an issue</h2>
            <p className="small text-secondary">Evidence file storage is not configured; attach files when backend storage is added.</p>
            <form onSubmit={async (event) => {
              event.preventDefault();
              setMutationError("");
              setNotice("");
              setMutationLoading(true);
              try {
                const form = event.currentTarget;
                const formData = new FormData(form);
                await api.issues.create({
                  type: formData.get("type"),
                  linkedOrderId: formData.get("linkedOrderId") || undefined,
                  description: formData.get("description"),
                  evidence: [],
                });
                setNotice("Your issue report was submitted.");
                form.reset();
                reload();
              } catch (requestError) {
                setMutationError(requestError.message);
              } finally {
                setMutationLoading(false);
              }
            }}>
              <div className="row g-3">
                <div className="col-md-4"><label className="form-label" htmlFor="support-type">Issue type</label><select id="support-type" name="type" className="form-select"><option>Delivery</option><option>Inventory</option><option>Support</option></select></div>
                <div className="col-md-8"><label className="form-label" htmlFor="support-order">Related order (optional)</label><select id="support-order" name="linkedOrderId" className="form-select"><option value="">No order link</option>{supportOrders.map((order) => <option key={order._id} value={order.orderId}>{order.orderId} · {order.productName}</option>)}</select></div>
                <div className="col-12"><label className="form-label" htmlFor="support-description">Description</label><textarea id="support-description" name="description" className="form-control" rows="3" maxLength="2000" required></textarea></div>
              </div>
              {mutationError && <div className="alert alert-danger mt-3">{mutationError}</div>}
              {notice && <div className="alert alert-success mt-3" role="status">{notice}</div>}
              <button className="btn btn-primary mt-3" disabled={mutationLoading} type="submit">{mutationLoading ? "Submitting…" : "Submit complaint"}</button>
            </form>
          </div></div>
          <h3 className="h6 fw-bold">Your reported issues</h3>
          <DataTable columns={["Issue ID", "Type", "Related Order", "Status", "Created"]} rows={reportedIssues.map((issue) => ({
            ...issue,
            id: issue._id,
            relatedOrder: issue.linkedOrderId?.orderId || "—",
            created: issue.createdAt ? new Date(issue.createdAt).toLocaleString() : "—",
          }))} emptyMessage="You have not reported any issues." />
        </ApiLoadState>
      </>
    );
  }

  return <div className="alert alert-light border">This view is not available.</div>;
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
