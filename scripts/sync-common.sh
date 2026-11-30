#!/usr/bin/env bash
# _common/ holds the code shared by the services (DB helper, auth middleware, HTTP client).
# Each service keeps its own copy so its Docker build context stays self-contained.
set -euo pipefail
cd "$(dirname "$0")/.."
for s in auth-service user-service complaint-service notification-service admin-service citizen-service document-service; do
  cp _common/middleware.js _common/http.js "services/$s/src/"
  [ "$s" != "admin-service" ] && cp _common/db.js "services/$s/src/"
  case "$s" in complaint-service|citizen-service) cp _common/documents.js "services/$s/src/" ;; esac
done
echo "Shared code synced."
