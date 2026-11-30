#!/usr/bin/env bash
# Builds all KhyberOne Docker images (tag 1.0.0), the same names the Kubernetes manifests expect.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="${VERSION:-1.0.0}"

build() { echo ">>> building khyberone/$1:$VERSION"; docker build -t "khyberone/$1:$VERSION" "$2"; }

for s in auth-service user-service complaint-service notification-service admin-service citizen-service document-service; do
  build "$s" "services/$s"
done
build frontend frontend
build gateway gateway
echo "All images built."
