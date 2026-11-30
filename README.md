# KhyberOne - Cloud-Native Citizen Services Platform for Khyber Pakhtunkhwa

Final Year Project (BS Computer Science - Software). A citizen portal for submitting and tracking public-service
complaints, built as microservices and deployed with Docker, Kubernetes and NGINX.

**Stack (as specified in the proposal):** React.js, Node.js + Express.js, PostgreSQL, REST APIs / microservices,
Docker, Kubernetes, NGINX, Git/GitHub, Postman.

```
Browser -> NGINX gateway -> frontend (React)
                         -> auth-service         -> auth_db
                         -> user-service         -> user_db
                         -> complaint-service    -> complaint_db   --(notify)--> notification-service -> notification_db
                         -> citizen-service      -> citizen_db     (identity, applications, certificates, family records)
                         -> document-service     -> document_db    (private attachments for complaints and applications)
                         -> admin-service (aggregates the others)
```
Full design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Administrators (officers)

Administrators have their own sign-in page, **http://localhost:8080/admin/login**, and a dashboard with registered citizens and
pending / approved / rejected identity counts, a queue of pending identity requests, and desks for applications, complaints and users.
Open a request to see the full submitted details, then **Approve** or **Reject** (the reason is optional). The decision is stored in
PostgreSQL together with the reviewer and time, the citizen is notified, and the citizen's identity page updates (it re-checks every 10 s).

No administrator password exists in the source code. Create administrators with the script - it asks for the password at a hidden prompt
and sends it over stdin (never in shell history or process arguments):

```bash
./scripts/create-admin.sh                          # Docker Compose: prompts for email and password
./scripts/create-admin.sh --reset-password me@example.com   # reset an administrator's password
./scripts/create-admin.sh --k8s                    # same, against the Kubernetes deployment
```
Passwords need 10+ characters with letters and numbers; placeholder/common passwords are refused. Optionally `./scripts/setup-env.sh`
generates a random first administrator (`ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`, seeded once on the first start of an empty database);
leave them empty in `.env` to skip that. Rules enforced by the backend: only the `admin` role can call review APIs (a citizen gets 403,
also for their own identity); an administrator cannot review their own identity; a request can be decided only while it is pending; the
admin list masks the CNIC and omits address/date of birth, which appear only when one request is opened.

Rebuild and run an existing installation (the database volume and all data are kept; the schema upgrade is automatic):

```bash
cd khyberone
docker compose down
docker compose up -d --build
./scripts/create-admin.sh
./scripts/smoke-test.sh        # needs ADMIN_EMAIL / ADMIN_PASSWORD in .env or exported
```

## What the portal offers

* **Citizen identity** - register an identity (CNIC, name, date of birth, address), officer verification, citizenship registration/verification, and corrections applied to the record once approved.
* **11 application services** - citizenship registration & verification, identity update/correction, birth, death and marriage registration, family registration certificate, domicile, residency, character and income certificates, general documentation services (attested copies, affidavits, NOC, duplicates). Forms are generated from one server-side catalogue that also validates submissions.
* **Family records** - add/edit/remove family members; they are included in the family registration certificate.
* **Complaints in 12 categories** with descriptions, supporting documents (PDF/JPG/PNG, 2 MB each, max 5) and a progress timeline.
* **Applications workflow** - submitted, under review, information required (the citizen can respond with documents), approved (certificate number issued, printable certificate) or rejected; every step notifies the citizen.
* **Public tracking and verification** by application reference (`APP-...`), certificate number (`CERT-...`) or complaint ID (`KP-...`); only masked, non-personal data is shown.
* **Admin console** - dashboard with live service health, application/identity/complaint desks, user roles.

**Access control:** every operation that submits or manages citizen data (identity, applications, family records, complaints, documents, profile, notifications) requires a signed-in user; anonymous visitors are redirected to sign in/register and returned to the page they wanted. Records are private to their owner (other people's IDs return 404); officer actions require the `admin` role. Only browsing the service catalogue and the masked public tracking are open. Passwords are bcrypt-hashed and sessions are JWTs (8 h); signing out clears the token in the browser.

The visible portal name is one constant (`PORTAL_NAME` in `frontend/src/constants.js`).

## Requirements (Ubuntu)

Docker (with the compose plugin), `curl`, `python3`. For Kubernetes also `kubectl` and a local cluster
(minikube / kind / k3s). To install everything: `./scripts/install-prereqs-ubuntu.sh` (then re-login for the docker group).

## 1. Run with Docker Compose

```bash
unzip khyberone.zip && cd khyberone
./scripts/setup-env.sh          # creates .env with random secrets and prints the admin login
docker compose up -d --build    # or: make up
./scripts/smoke-test.sh         # end-to-end check (or: make smoke)
```
Open **http://localhost:8080**. Citizens self-register in the UI. Administrators sign in at **/admin/login** (link "Staff sign in" in the footer) - see *Administrators* below. Stop with `docker compose down` (`make clean` also deletes the database volume).

## 2. Run on Kubernetes (minikube example)

```bash
minikube start --driver=docker
minikube addons enable metrics-server        # needed by the autoscalers
./scripts/k8s-deploy.sh                      # builds images, loads them into minikube, creates the Secret, applies k8s/
kubectl -n khyberone port-forward svc/gateway 8080:80     # then browse http://localhost:8080
./scripts/smoke-test.sh                      # in a second terminal
```
Works the same on kind (`kind create cluster`) and k3s. Remove everything with `./scripts/k8s-destroy.sh`.

### Scalability and availability testing (proposal objective 8)

```bash
./scripts/loadtest.sh http://localhost:8080 3000 50     # load generator
kubectl -n khyberone get hpa,pods -w                    # watch the autoscalers react (other terminal)
./scripts/k8s-scale-test.sh                             # manual scale to 4 replicas + kill a pod (self-healing) + smoke test
```

## Project layout

```
docker-compose.yml        full local stack
gateway/                  NGINX gateway image (template-based routing config)
frontend/                 React + Vite app, served by NGINX in its image
services/<name>/          auth, user, complaint, notification, citizen, document, admin microservices (Node/Express)
_common/                  code shared by services (copied into each; `make sync-common` re-syncs)
db/init/                  creates one database per service in Postgres
k8s/                      Kubernetes manifests (kustomize) + optional ingress / network policies
scripts/                  setup-env, build-images, k8s-deploy/destroy, smoke-test, loadtest, scale-test, prerequisites
docs/ARCHITECTURE.md      diagrams, design decisions, API summary
.github/workflows/ci.yml  GitHub Actions: unit tests, image build, compose smoke test
```

## Development without Docker

```bash
docker compose up -d postgres                 # only the database
cd services/auth-service && npm install && DB_HOST=localhost DB_NAME=auth_db DB_USER=... DB_PASSWORD=... \
  JWT_SECRET=dev INTERNAL_API_KEY=dev npm start        # port 4001 (note: the Postgres port is not published by default)
cd frontend && npm install && npm run dev     # http://localhost:5173, /api proxied to the gateway on :8080
```
Unit tests (no dependencies required): `make test`.

## Configuration

| Variable | Purpose |
|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` | database credentials |
| `JWT_SECRET` | signs/verifies login tokens (shared by all services) |
| `INTERNAL_API_KEY` | authenticates service-to-service `/internal/*` calls |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | administrator account created on first start |
| `GATEWAY_PORT` | host port of the gateway (default 8080) |

## Security notes

* Passwords hashed with bcrypt; JWT expiry 8 h; admin API and status changes require the `admin` role.
* `/internal/*` is never routed by the gateway; `/api/auth` is rate limited (10 req/s per IP, burst 20).
* Production hardening still to do: HTTPS/TLS termination (Ingress + cert-manager), secret management (e.g. sealed
  secrets/Vault), a managed or replicated PostgreSQL, refresh tokens, and image scanning.

## Known limitations

* No HTTPS by default; notifications are in-app only (the notification service logs where an email/SMS gateway would plug in).
* One PostgreSQL pod with a single PVC (fine for a demo, not highly available).
* Uploaded documents are stored in PostgreSQL (simple and private; for large volumes move them to object storage).
* Sessions are stateless JWTs, so signing out clears the browser token but cannot revoke a token already issued (it expires after 8 h).
* Officers decide applications manually; there is no integration with external government databases (out of scope in the proposal).
* Schemas are created at start-up (idempotent `CREATE TABLE IF NOT EXISTS`) rather than with a migration tool.
