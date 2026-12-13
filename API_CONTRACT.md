# SupplyChainIQ API

The Express API defaults to `http://localhost:5000/api`. Set `VITE_API_BASE_URL` in the frontend environment to use a different API origin. Authenticated requests use `Authorization: Bearer <token>`; successful collection endpoints return `{ "data": [...] }`, and successful single-record endpoints generally return `{ "data": { ... } }`. Errors return `{ "message": "..." }`.

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and set a MongoDB URI and a `JWT_SECRET` of at least 32 characters. Keep `.env` local and private.
2. Set `FRONTEND_ORIGIN` to the Vite origin if it differs from `http://localhost:5173`.
3. From `backend`, run `npm install`, then `npm run dev`.
4. From `frontend`, run `npm run dev`.
5. To provision the initial administrator, set `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and a `BOOTSTRAP_ADMIN_PASSWORD` (12–128 characters) in the backend environment, and run `npm run bootstrap-admin` from `backend`. This one-off command connects to MongoDB, creates an Admin only when none exists, and becomes a no-op on later runs. It is intentionally not run on normal server startup. Remove the temporary bootstrap values afterward.

`GET /api/health` reports API availability and MongoDB connection state. Public signup creates Customer or Warehouse Manager accounts; it cannot create an Admin. Administrators can create and manage all supported roles through the protected user API. Password hashes are never returned.

## Authentication

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /auth/register` | Public | Create a Customer or Warehouse Manager |
| `POST /auth/login` | Public | Authenticate and receive a JWT |
| `GET /auth/me` | Any authenticated role | Validate the current session |

Registration body:

```json
{ "name": "Example User", "email": "user@example.test", "password": "at-least-8-characters", "role": "Customer" }
```

Omit `role` for a Customer account. Login and registration return `{ "user": { "id", "name", "email", "role", "accountStatus" }, "token": "..." }`. Public signup rejects the Admin role.

## Warehouses

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /warehouses` | Any authenticated role | List warehouses (Customers see active locations only) |
| `GET /warehouses/:id` | Admin, Warehouse Manager | Get a warehouse by ID or warehouse code |
| `POST /warehouses` | Admin | Create a warehouse |
| `PATCH /warehouses/:id` | Admin | Update warehouse fields |
| `DELETE /warehouses/:id` | Admin | Delete only if no inventory or assigned orders reference it |

Creation accepts `name`, `location`, `capacity`, and optional `assignedManager` (an active Warehouse Manager's user ID), `latitude`, `longitude`, `operationalStatus`, and `reason`. Admins can update `assignedManager`; status values are `Active`, `Inactive`, and `Near capacity`. Updates that change data require a `reason`. Warehouse Managers can list and read only warehouses assigned to their account. Existing warehouses are unassigned until an Admin assigns them.

## Inventory

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /inventory/catalog` | Any authenticated role | Customer-safe product availability catalogue |
| `GET /inventory?warehouse=...&search=...&status=...` | Admin, Warehouse Manager | List inventory; Warehouse Managers are restricted to assigned warehouses; optional filters use warehouse ID/code, SKU/product name, or verification status |
| `GET /inventory/:id` | Admin, Warehouse Manager | Get an inventory record |
| `POST /inventory` | Admin, Warehouse Manager | Create an inventory record |
| `PATCH /inventory/:id` | Admin, Warehouse Manager | Update inventory quantities or location |
| `POST /inventory/verify` | Admin, Warehouse Manager | Record a physical count and discrepancy |

Verification body:

```json
{ "warehouseId": "WH-002", "inventoryId": "SKU-1001", "physicalQuantity": 232, "reason": "Physical count" }
```

`warehouseId` is optional when an inventory record ID uniquely identifies the target; it is required when the SKU appears in multiple warehouses. The response includes the updated record, discrepancy, and verification time. Customer catalogue records expose SKU, product name, aggregate verified available quantity, and whether any verified usable stock exists, not warehouse inventory details. Order placement rejects quantities above the aggregate verified available quantity at request time.

Usable stock is derived from verified physical quantity minus reserved and damaged quantities, never below zero. Unverified stock is not available for ordering. The backend checks available stock when an order is placed, but does not yet atomically reserve inventory against simultaneous orders.

## Orders and tracking

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /orders` | Customer | Place an order |
| `GET /orders` | All authenticated roles | List orders (Customers see only their own; Warehouse Managers see orders assigned to their warehouses and eligible unallocated orders for stocked SKUs) |
| `GET /orders/:id` | All authenticated roles | Get an order subject to the same customer ownership and Warehouse Manager assignment checks |
| `GET /orders/:id/tracking` | All authenticated roles | Return status history subject to role-specific order access |
| `PATCH /orders/:id/status` | Admin, Warehouse Manager | Advance an order; Warehouse Managers can update only orders assigned to their warehouses or eligible unallocated orders, and can allocate only to their assigned warehouses |

Order body:

```json
{ "SKU": "SKU-1001", "quantity": 2, "deliveryAddress": "Example delivery address" }
```

Status updates must follow `ORDER_PLACED → WAREHOUSE_ALLOCATED → PROCESSING → DISPATCHED → IN_TRANSIT → DELIVERED`. Allocation requires `assignedWarehouseId`; later updates accept `deliveryStatus` and optional `remarks`. Tracking history is an operational status log, not live GPS tracking.

## Issues

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /issues` | All authenticated roles | List issues (Customers see only issues they reported; Warehouse Managers see issues they created/are assigned or linked to an assigned warehouse/order) |
| `POST /issues` | All authenticated roles | Report an issue; linked orders and warehouses are access-checked |
| `PATCH /issues/:id` | Admin, Warehouse Manager | Update an accessible issue's status, assignment, description, evidence references, or history; Warehouse Managers may assign only to themselves |

Creation accepts `type` (`Inventory`, `Delivery`, `Maintenance`, or `Support`), `description`, and optional `linkedOrderId`, `linkedWarehouseId`, `linkedSKU`, and `evidence` (string references). Customer-linked orders are ownership-checked. File upload/storage is not configured.

## Audit

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /audit` | Admin, Warehouse Manager | Admins list up to 250 recent audit entries; Warehouse Managers see only their own events, without before/after record values |
| `GET /audit/verify` | Admin, Warehouse Manager | Verify the stored audit chain |

Audit listing intentionally omits raw hashes and hash-chain internals. Verification returns `valid`, `checkedCount`, `tamperingDetected`, and `integrityStatus`; no hash value is exposed to the frontend.

## Users

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /users` | Admin | List users without password hashes |
| `POST /users` | Admin | Create a Customer or Warehouse Manager account |
| `POST /users/admins` | Admin | Create an additional Admin account (12–128 character password required) |
| `PATCH /users/:id` | Admin | Change `accountStatus` or `role` |

Roles are `Admin`, `Warehouse Manager`, and `Customer`; account status is `Active` or `Suspended`.
Admin creation normalizes email, hashes the password once with bcrypt, returns only public account fields, and relies on the unique email index to reject duplicates. Public signup cannot create Admin accounts.

## Roads

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /roads` | Admin, Warehouse Manager | List road connections |
| `POST /roads` | Admin | Create a road connection |
| `PATCH /roads/:id` | Admin | Update a road connection |
| `DELETE /roads/:id` | Admin | Delete a road connection |

Road records contain `source`, `destination`, `distance`, `travelWeight`, and `status` (`Available` or `Blocked`). There are no route-optimization, demand-forecast, inventory anomaly detection, or disruption-simulation API endpoints in this backend; the frontend displays a clear unavailable state for these features instead of generating demo results. Notifications also have no backend endpoint.
