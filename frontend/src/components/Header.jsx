import { useLocation, useNavigate } from "react-router-dom";

const titles = {
  "/dashboard": ["Dashboard", "Your supply chain at a glance."],
  "/warehouses": ["Warehouses", "Manage warehouse locations and capacity."],
  "/inventory": ["Inventory", "Monitor stock across warehouses."],
  "/orders": ["Orders", "Track and prioritize customer orders."],
  "/optimization": ["Optimization", "Explore fulfillment and route recommendations."],
  "/ai-insights": ["AI Insights", "Review predictions and decision explanations."],
  "/warehouse": ["Warehouse Dashboard", "Central warehouse operations overview."],
  "/customer/orders": ["Customer Orders", "Review and track your orders."],
};

export default function Header({ user, onSignOut }) {
  const location = useLocation();
  const navigate = useNavigate();
  const roleLabel = user?.role ? `${user.role} workspace` : "Operations workspace";
  const pathTitle = location.pathname.split("/").filter(Boolean).slice(-1)[0] || "overview";
  const titleLabel = pathTitle === "overview"
    ? "Overview"
    : pathTitle
      .replace(/-/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const [fallbackTitle, fallbackSubtitle] = titles[location.pathname] || [titleLabel, roleLabel];

  return (
    <header className="app-header">
      <div>
        <h1>{fallbackTitle}</h1>
        <p className="mb-0">{fallbackSubtitle}</p>
      </div>

      <div className="app-header-actions">
        <button
          className="btn btn-outline-secondary header-logout"
          type="button"
          onClick={() => {
            onSignOut();
            navigate("/login", { replace: true });
          }}
        >
          <i className="bi bi-box-arrow-right me-2" aria-hidden="true"></i>Sign out
        </button>
      </div>
    </header>
  );
}