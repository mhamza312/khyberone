# KhyberOne - Architecture

## Overview

```mermaid
flowchart LR
  U[Browser] -->|HTTP :8080| G[NGINX gateway]
  G -->|/| F[frontend - React SPA served by NGINX]
  G -->|/api/auth| A[auth-service :4001]
  G -->|/api/users| US[user-service :4002]
  G -->|/api/complaints| C[complaint-service :4003]
  G -->|/api/notifications| N[notification-service :4004]
  G -->|/api/citizen| CZ[citizen-service :4006]
  G -->|/api/documents| DOC[document-service :4007]
  G -->|/api/admin| AD[admin-service :4005]
  A -- internal: create profile --> US
  C -- internal: notify --> N
  C -- internal: verify/attach files --> DOC
  CZ -- internal: notify, verify/attach files --> N & DOC
  AD -- internal: stats, users, roles, health --> A & US & C & N
  A --> DB1[(auth_db)]
  US --> DB2[(user_db)]
  C --> DB3[(complaint_db)]
  N --> DB4[(notification_db)]
  CZ --> DB5[(citizen_db)]
  DOC --> DB6[(document_db)]
  subgraph PostgreSQL
    DB1
    DB2
    DB3
    DB4
    DB5
    DB6
  end
```

## Services

| Service | Port | Owns | Responsibility |
|---|---|---|---|
| gateway (NGINX) | 8080 | - | Single entry point; routes `/api/*` to services and `/` to the frontend; rate-limits `/api/auth`; never exposes `/internal/*` |
| frontend | 80 | - | React SPA (citizen + admin UI), served by NGINX |
| auth-service | 4001 | `auth_db.users` | Registration, login, JWT issuing, role changes, admin seeding |
| user-service | 4002 | `user_db.profiles` | Citizen profiles (phone, district, address) |
| complaint-service | 4003 | `complaint_db.complaints`, `complaint_events` | Submission, tracking IDs, status workflow with audit timeline, statistics |
| notification-service | 4004 | `notification_db.notifications` | In-app notifications for complaint events |
| citizen-service | 4006 | `citizen_db.identities`, `applications`, `application_events`, `family_members` | Identity registration/verification, 11 application services driven by one field catalogue, approval workflow, certificates, family records, public verification |
| document-service | 4007 | `document_db.documents` | Private attachments (PDF/JPG/PNG, magic-byte checked, 2 MB, owner/admin access only) for complaints and applications |
| admin-service | 4005 | none (stateless) | Dashboard aggregation, user/role management, live service health |

## Design decisions

* **Database per service.** One PostgreSQL instance, four logical databases; no service reads another's tables.
* **Authentication.** auth-service signs HS256 JWTs (`sub`, `email`, `role`, `name`). Every service verifies the token locally with the shared `JWT_SECRET`, so there is no per-request call to auth-service.
* **Role-based access.** Roles `citizen` and `admin`. Citizens only ever see their own complaints (other people's IDs return 404, not 403). Only admins can change status, view all complaints and use `/api/admin/*`.
* **Service-to-service calls** use plain REST with an `x-internal-key` header on `/internal/*` routes. The gateway returns 404 for `/internal`, so these are reachable only inside the cluster/network.
* **Resilience.** Notifications are fire-and-forget (a notification outage never fails a complaint). Registration rolls back the account if the profile cannot be created. Admin user list degrades gracefully if user-service is down. Services wait for the database and expose `/health` (liveness) and `/ready` (readiness).
* **Dynamic upstream resolution in NGINX.** Upstreams are resolved at request time through the platform DNS (Docker or kube-dns), so the gateway survives pod restarts/IP changes and can start before the backends.

## Identity review

`pending -> verified | rejected` (decided once; a rejected citizen edits and resubmits, which makes it `pending` again and clears the old review).
Each decision records `reviewed_by`, `reviewer_name`, `reviewed_at` (additive `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` migration, safe on
existing databases). The decision is an atomic `UPDATE ... WHERE status = 'pending'`, so two officers cannot both decide a request, and an
officer cannot review their own record. Administrator accounts are provisioned by `auth-service/src/createAdmin.js`
(`scripts/create-admin.sh`) or the optional environment seed; both enforce the same password policy.

## Application workflow

`submitted -> under_review -> (information_required <-> under_review) -> approved | rejected`. Approval is final. Approving a
certificate-type service issues a unique `CERT-YYYY-NNNNNN` number; approving *citizenship registration* marks the identity as
citizenship-verified; approving an *identity correction* writes the new value into the identity record (re-validated first).
Services require either a registered identity or a verified identity (see the catalogue's `requires` field).

## Kubernetes layout (`k8s/`)

* `postgres.yaml` - StatefulSet + 1 Gi PVC + init ConfigMap creating the four databases.
* `services/*.yaml` - Deployment (2 replicas, probes, resource requests/limits, non-root, rolling update with zero unavailable), ClusterIP Service and HorizontalPodAutoscaler (2-6 replicas at 70 % CPU).
* `frontend.yaml`, `gateway.yaml` - the gateway is exposed as NodePort `30080` (service port 80) and also autoscaled.
* `configmap.yaml` - non-secret settings; the `khyberone-secrets` Secret is created from `.env` by `scripts/k8s-deploy.sh`.
* `optional/ingress.yaml`, `optional/network-policies.yaml` - Ingress host `khyberone.local` and a least-privilege network policy set.

## API summary (via gateway)

| Method & path | Access |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | public |
| `GET /api/auth/me` | any signed-in user |
| `GET/PUT /api/users/me` | signed-in |
| `POST /api/complaints`, `GET /api/complaints`, `GET /api/complaints/:id` | signed-in (citizens: own only) |
| `GET /api/complaints/track/:trackingId`, `GET /api/complaints/meta` | public |
| `PATCH /api/complaints/:id/status` | admin |
| `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` | signed-in |
| `GET /api/citizen/services` (catalogue), `GET /api/citizen/track/:ref` (masked verification) | public |
| `GET/POST/PUT /api/citizen/identity` | signed-in (own record; verified identities change only via a correction application) |
| `POST/GET /api/citizen/applications`, `GET .../:id`, `POST .../:id/respond`, `GET .../:id/certificate` | signed-in (own only; admin sees all) |
| `GET/POST/PUT/DELETE /api/citizen/family` | signed-in (own only) |
| `POST /api/auth/admin/login` | public endpoint, succeeds only for administrator accounts (generic 401 otherwise) |
| `GET /api/citizen/admin/identities` (masked list), `GET .../identities/:id` (full record), `PATCH .../identities/:id/status` (approve/reject, optional note) | admin |
| `PATCH /api/citizen/applications/:id/status` | admin |
| `POST /api/documents`, `GET /api/documents?ownerType&ownerId`, `GET .../:id/download`, `DELETE .../:id` | signed-in (owner; admin can read) |
| `GET /api/admin/dashboard`, `/users`, `/system`; `PATCH /api/admin/users/:id/role` | admin |
