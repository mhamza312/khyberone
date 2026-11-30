#!/usr/bin/env bash
# Demonstrates manual scaling and self-healing in Kubernetes, then re-runs the smoke test.
# Requires:  kubectl -n khyberone port-forward svc/gateway 8080:80   running in another terminal.
set -euo pipefail
cd "$(dirname "$0")/.."
NS=khyberone
BASE="${1:-http://localhost:8080}"

echo ">>> scaling complaint-service to 4 replicas"
kubectl -n $NS scale deployment/complaint-service --replicas=4
kubectl -n $NS rollout status deployment/complaint-service --timeout=180s
kubectl -n $NS get pods -l app=complaint-service

echo ">>> self-healing: deleting one auth-service pod, Kubernetes should replace it"
POD=$(kubectl -n $NS get pods -l app=auth-service -o jsonpath='{.items[0].metadata.name}')
kubectl -n $NS delete pod "$POD" --wait=false
kubectl -n $NS rollout status deployment/auth-service --timeout=180s
kubectl -n $NS get pods -l app=auth-service

echo ">>> functional smoke test while scaled"
./scripts/smoke-test.sh "$BASE"

echo ">>> restoring replicas (HPA manages the range 2-6)"
kubectl -n $NS scale deployment/complaint-service --replicas=2
