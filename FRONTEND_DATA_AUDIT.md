# Frontend Data Audit

## Initial findings

The audit found operational demo records in:

- `frontend/src/services/api.js`: `mockApi` contained sample orders, warehouse metrics, reliability counts, activities, alerts, warehouses, and products.
- `frontend/src/pages/RoleWorkspace.jsx`: role dashboards and warehouse/customer sections contained fixed metrics, sample tables, prototype notifications, and simulated forecast, anomaly, disruption, allocation, and routing results.
- `frontend/src/pages/Dashboard.jsx`: fixed dashboard metrics and recent activity.
- `frontend/src/pages/Warehouses.jsx`: sample warehouses and browser-only creation.
- `frontend/src/pages/Orders.jsx`: sample orders and browser-only status updates.
- `frontend/src/pages/Inventory.jsx`: sample inventory, reorder levels, and browser-only quantity adjustments.
- `frontend/src/pages/Optimization.jsx`: sample candidate warehouses and fabricated recommendation calculations.
- `frontend/src/pages/AIInsights.jsx`: fixed rule-based sample insights.
- `frontend/src/SessionContext.jsx`: a legacy demo-session storage key.

The obsolete generic pages were removed. Their old URLs now redirect into the authenticated user's role workspace.

## Changes made

- Admin, Warehouse Manager, and Customer dashboards load from the existing API. Dashboard statistics are derived from returned records; tables show API data and empty states.
- API loading and error states use the existing `useApiResource` hook. Mutations report success only after the backend confirms and reload the affected collection.
- Removed `mockApi` and the demo session-key handling.
- Added Admin forms for warehouse assignment, inventory create/update, road creation/status changes, issue reporting, and user creation; existing Admin creation remains protected by the Admin-only API.
- Added Warehouse Manager issue creation; inventory verification and order/issue updates use existing endpoints.
- Customer catalog, orders, tracking, and issue reports use existing customer-scoped APIs.
- Added a Warehouse `assignedManager` relationship and server-side authorization filters for warehouses, inventory, orders, and issues. Existing warehouse records are not auto-assigned; an Admin must assign them.
- Warehouse Manager audit listings are restricted to the manager's own events and omit before/after record values.
- Unsupported forecast, anomaly detection, disruption simulation, route optimization, AI insights, and notifications show explicit unavailable states instead of fabricated data.

## Existing API coverage

- **Admin:** `/users`, `/warehouses`, `/inventory`, `/orders`, `/issues`, `/audit`, and `/roads`.
- **Warehouse Manager:** assigned `/warehouses`, `/inventory`, eligible/assigned `/orders`, scoped `/issues`, and own `/audit` events.
- **Customer:** `/inventory/catalog`, own `/orders` and tracking, and own `/issues`.

The frontend does not substitute sample records when these APIs fail.

## Backend capabilities still missing

There are no backend endpoints for demand forecasting, anomaly detection, disruption simulation, route optimization, AI insights, or notifications. The frontend does not generate substitute results. File storage for issue evidence is also not configured.

## Data-entry requirement

After signing in as Admin, assign existing warehouses to active Warehouse Manager accounts in **Warehouse Management**. Unassigned warehouses remain inaccessible to Warehouse Managers until assigned.
