# Frontend API Contract

Configure the frontend with `VITE_API_BASE_URL`. The default is `http://localhost:5000/api`.

All write endpoints require backend authentication and authorization. The current frontend demo uses clearly labelled mock data and browser state only.

## Warehouses

- `GET /warehouses` — list warehouse records.
- `POST /warehouses` — create a warehouse.

Request:
```json
{ "name": "North Distribution Center", "location": "Delhi", "capacity": 5000, "status": "Active" }
```

## Inventory

- `GET /inventory?warehouse=...&search=...&status=...`
- `POST /inventory/verify`

Verification request:
```json
{
  "warehouseId": "WH-002",
  "inventoryId": "SKU-1001",
  "recordedQuantity": 240,
  "physicalQuantity": 232,
  "reason": "Physical verification"
}
```

## Orders

- `GET /orders`
- `PATCH /orders/:id/status`

Status request:
```json
{ "allocationStatus": "Allocated", "processingStatus": "Processing", "deliveryStatus": "Pending" }
```

## Issues

- `GET /issues`
- `POST /issues`

Request:
```json
{
  "type": "Delivery",
  "linkedOrderId": "ORD-1042",
  "description": "Package not received",
  "evidence": [],
  "assignedTo": null
}
```

## Audit

- `GET /audit`

Each frontend-facing record may include actor, action, relatedRecord, previousValue, updatedValue, reason, timestamp, and a verification result (`integrityStatus` and `tamperingDetected`). Do not return raw hashes or hash-chain internals to the frontend. Hash calculation and verification remain backend-only.

## Users

- `GET /users`
- `PATCH /users/:id/status`

The frontend uses `Admin`, `Warehouse Manager`, and `Customer` role labels. Public signup must not issue an Admin role.

## Optimization

- `POST /optimization/allocation`
- `POST /optimization/route`

Allocation response fields: `orderId`, `requiredProduct`, `requiredQuantity`, candidate warehouses with recorded, reserved, damaged, usable stock, reliability classification, capacity, operational status, route feasibility, recommendation, and explanation.

Route response fields: `source`, `destination`, `route`, `distance`, `feasible`, and `alternativeRoute`. Routes must be calculated by the backend Python or Express service; the React frontend must only display returned results.

## Forecasting and Disruptions

- `POST /forecast/demand`
- `POST /simulation/disruption`

These endpoints are placeholders for later backend integration. The frontend must not claim that a model ran or that a result is real unless the backend supplies that result.
