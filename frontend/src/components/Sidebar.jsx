import { NavLink } from "react-router-dom";

const roleLinks = {
  Admin: [
    ["overview", "Overview", "bi-grid-1x2"],
    ["warehouses", "Warehouses", "bi-buildings"],
    ["inventory", "Inventory", "bi-box-seam"],
    ["orders", "Orders", "bi-receipt"],
    ["roads", "Road Network", "bi-signpost-split"],
    ["users", "Users & Roles", "bi-person-badge"],
    ["audit", "Audit History", "bi-clock-history"],
    ["issues", "Issues", "bi-exclamation-diamond"],
    ["optimization", "Optimization", "bi-diagram-3"],
    ["insights", "AI Insights", "bi-lightbulb"],
  ],
  "Warehouse Manager": [
    ["overview", "Overview", "bi-grid-1x2"],
    ["verification", "Verification", "bi-clipboard-check"],
    ["reliability", "Reliability", "bi-shield-check"],
    ["forecast", "Demand Forecast", "bi-bar-chart"],
    ["anomalies", "Anomalies", "bi-exclamation-triangle"],
    ["issues", "Issues", "bi-exclamation-diamond"],
    ["simulation", "Disruption Simulation", "bi-lightning"],
    ["allocation", "Alternative Allocation", "bi-diagram-3"],
    ["routes", "Route Optimization", "bi-signpost-2"],
    ["orders", "Order Processing", "bi-receipt"],
    ["audit", "Audit Verification", "bi-link-45deg"],
  ],
  Customer: [
    ["overview", "Overview", "bi-grid-1x2"],
    ["catalog", "Product Catalogue", "bi-grid"],
    ["availability", "Availability", "bi-box-seam"],
    ["place-order", "Place Order", "bi-bag-plus"],
    ["orders", "My Orders", "bi-receipt"],
    ["tracking", "Order Tracking", "bi-truck"],
    ["notifications", "Notifications", "bi-bell"],
    ["support", "Support", "bi-chat-square-text"],
  ],
};

export default function Sidebar({ user }) {
  const role = user?.role || "Customer";
  const root = role === "Admin" ? "/admin" : role === "Warehouse Manager" ? "/warehouse" : "/customer";
  const links = roleLinks[role].map(([section, label, icon]) => ({
    to: section === "overview" ? root : `${root}/${section}`,
    label,
    icon,
    isOverview: section === "overview",
  }));
  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark"><i className="bi bi-boxes"></i></span>
        SupplyChainIQ
      </div>
      <div className="sidebar-caption">{role} Workspace</div>

      <div className="sidebar-section-label">Workspace</div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.isOverview}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <i className={`bi ${link.icon}`} aria-hidden="true"></i>
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-account">
        <div className="sidebar-avatar">
          <i className="bi bi-person-fill" aria-hidden="true"></i>
        </div>
        <div className="sidebar-account-details">
          <div className="sidebar-account-name">{user?.name}</div>
          <div className="sidebar-account-caption">{user?.email}</div>
        </div>
      </div>
    </aside>
  );
}