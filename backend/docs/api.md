# HRSystem Backend API Documentation

## Base URL
- Production: `https://api.hrmsystem.local/api/v1`
- Development: `http://localhost:4000/api/v1`

---

## Health & Probes
- `GET /health` - System health probe (Uptime, Memory, Status)
- `GET /health/ready` - Readiness check (Database connectivity)

---

## Biometric ADMS
- `GET /iclock/cdata` - Handshake & ping from ZKTeco biometric terminals
- `POST /iclock/cdata` - Push realtime attendance logs from device

---

## Core Resources
- `/auth` - Authentication & token verification
- `/employees` - Employee CRUD & profile management
- `/attendance` - Attendance logs, daily check-in / check-out
- `/leave` - Leave requests & approvals
- `/settings` - Company settings & configuration


## Asset resources

All paths below are relative to `/api/v1`. Swagger provides request schemas, examples and access requirements.

| Resource | Operations |
| --- | --- |
| `/it/assets` | POST inventory |
| `/it/assets/:id` | GET details, PATCH details, DELETE inventory |
| `/it/assets/assignments` | GET cycles, POST one or multiple assignments |
| `/it/assets/assignments/:id` | GET cycle, PATCH correction, DELETE record from display |
| `/it/assets/assignments/:id/return` | POST single return |
| `/it/assets/returns` | POST atomic batch return |
| `/it/assets/transfers` | POST transfer |
| `/it/assets/transfers/:id` | PATCH correction, DELETE record from display |

Assignment `:id` is the ID in `it_asset_assignments`. It differs from the audit event ID and the `expected_revision` token. PATCH and DELETE accept `?part=assignment` (default) or `?part=return`, preserving independent corrections and display deletion for each handover action. PATCH changes supplied fields only; empty condition strings clear their values. An assignment cannot be deleted before return except through the existing guarded force operation.

GET assignments accepts `status=assigned|returned`, `branchId`, `asset_id`, and `employee_id` within management permissions. `scope=mine&status=assigned|returned` returns the authenticated employee's personal asset view; management filters are unavailable in that scope.

POST assignments accepts either `{ employee_id, assignments: [...] }` or `{ employee_id, asset_tags: [...] }`. POST batch returns accepts `{ employee_id, date, remark, assets: [...] }`; each asset includes `expected_assignment_id`. Single returns derive the employee and asset from the assignment ID. Batch operations remain atomic.

The previous assign, assign-batch, assign-by-tags, return-batch, mine, mine/returns, records, details and change-status routes have been replaced by these resource routes. Deploy the frontend and backend together. Existing settings, requests, request decisions and movement-plan routes remain available. No database migration is required for this route refactor.


Asset reads also share the `/it/assets` prefix:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/it/assets/overview` | Inventory, history and reporting data |
| GET | `/it/assets/catalog` | Employee assignment picker catalog |
| GET | `/it/assets/employees/:id` | Assets for one employee (employee ID) |
| GET | `/it/assets/requests/options` | Request categories and approval context |
| POST | `/it/assets/requests/:id/decisions` | Submit a request workflow decision |

Individual status definitions and transfers use `:id` consistently. Transfer IDs still identify audit events; employee asset reads still use employee IDs. All 46 asset-related operations are under `/it/assets`. Catalog saves use PUT because they replace configuration; individual asset, assignment and transfer corrections use PATCH. Deploy frontend and backend together when updating these paths. Authorization and response contracts are unchanged.
