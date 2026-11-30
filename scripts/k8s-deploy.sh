#!/usr/bin/env bash
# Builds the images, loads them into your local cluster (minikube / kind / k3s / Docker Desktop),
# creates the Secret from .env and applies the manifests.
set -euo pipefail
cd "$(dirname "$0")/.."

NS=khyberone
need() { command -v "$1" >/dev/null 2>&1 || { echo "ERROR: '$1' is required but not installed (see scripts/install-prereqs-ubuntu.sh)"; exit 1; }; }
need docker; need kubectl

./scripts/setup-env.sh
# shellcheck disable=SC1091
set -a; . ./.env; set +a

kubectl cluster-info >/dev/null 2>&1 || { echo "ERROR: no reachable Kubernetes cluster. Start one first, e.g.: minikube start"; exit 1; }

./scripts/build-images.sh

IMAGES="auth-service user-service complaint-service notification-service citizen-service document-service admin-service frontend gateway"
CTX="$(kubectl config current-context)"
echo ">>> loading images into cluster (context: $CTX)"
case "$CTX" in
  minikube*)
    need minikube
    for i in $IMAGES; do minikube image load "khyberone/$i:1.0.0"; done ;;
  kind-*)
    need kind
    for i in $IMAGES; do kind load docker-image "khyberone/$i:1.0.0" --name "${CTX#kind-}"; done ;;
  *k3s*|default)
    if command -v k3s >/dev/null 2>&1; then
      for i in $IMAGES; do docker save "khyberone/$i:1.0.0" | sudo k3s ctr images import -; done
    else
      echo "Context '$CTX': assuming the cluster shares the local Docker image store (e.g. Docker Desktop)."
    fi ;;
  *)
    echo "WARNING: unknown cluster type '$CTX'. If pods show ImagePullBackOff, load the images into the cluster manually." ;;
esac

kubectl apply -f k8s/namespace.yaml
kubectl -n "$NS" create secret generic khyberone-secrets \
  --from-literal=POSTGRES_USER="$POSTGRES_USER" \
  --from-literal=POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
  --from-literal=JWT_SECRET="$JWT_SECRET" \
  --from-literal=INTERNAL_API_KEY="$INTERNAL_API_KEY" \
  --from-literal=ADMIN_EMAIL="$ADMIN_EMAIL" \
  --from-literal=ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -k k8s/

echo ">>> waiting for rollouts (first start pulls postgres and can take a minute or two)"
kubectl -n "$NS" rollout status statefulset/postgres --timeout=300s
for d in auth-service user-service complaint-service notification-service citizen-service document-service admin-service frontend gateway; do
  kubectl -n "$NS" rollout status deployment/$d --timeout=300s
done

echo
kubectl -n "$NS" get pods,svc,hpa
cat <<MSG

KhyberOne is running in Kubernetes.

Open it with ONE of:
  kubectl -n $NS port-forward svc/gateway 8080:80      ->  http://localhost:8080
  minikube service gateway -n $NS --url                (minikube)
  NodePort 30080 on your node IP                       (kind/k3s/others)

Admin login: $ADMIN_EMAIL / $ADMIN_PASSWORD
Autoscaling needs metrics-server (minikube: 'minikube addons enable metrics-server').
MSG
