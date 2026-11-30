#!/usr/bin/env bash
# Removes the whole KhyberOne namespace (including the database volume).
set -euo pipefail
kubectl delete namespace khyberone --ignore-not-found
echo "KhyberOne removed from the cluster."
