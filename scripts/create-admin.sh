#!/usr/bin/env bash
# Creates an administrator account, promotes an existing account, or resets an administrator's password.
# The password is typed at a hidden prompt and sent to the auth-service over stdin: it is never stored in this
# script, in your shell history, or in a process argument list.
#
#   ./scripts/create-admin.sh                       # Docker Compose: prompts for email + password
#   ./scripts/create-admin.sh officer@example.com   # email given, password prompted
#   ./scripts/create-admin.sh --reset-password officer@example.com
#   ./scripts/create-admin.sh --k8s                 # same, but inside the Kubernetes cluster
set -euo pipefail
cd "$(dirname "$0")/.."

MODE=compose; RESET=""; EMAIL=""
for a in "$@"; do
  case "$a" in
    --k8s) MODE=k8s ;;
    --reset-password) RESET="--reset-password" ;;
    -h|--help) sed -n 2,12p "$0"; exit 0 ;;
    -*) echo "Unknown option: $a" >&2; exit 2 ;;
    *) EMAIL="$a" ;;
  esac
done

if [ -z "$EMAIL" ]; then read -r -p "Administrator email: " EMAIL; fi
[ -n "$EMAIL" ] || { echo "Email is required" >&2; exit 2; }

read -r -s -p "Password (min 10 characters, letters and numbers): " PW; echo
read -r -s -p "Repeat password: " PW2; echo
[ "$PW" = "$PW2" ] || { echo "Passwords do not match" >&2; exit 1; }

if [ "$MODE" = k8s ]; then
  printf '%s' "$PW" | kubectl -n khyberone exec -i deploy/auth-service -- \
    env ADMIN_EMAIL="$EMAIL" node src/createAdmin.js --password-stdin $RESET
else
  printf '%s' "$PW" | ADMIN_EMAIL="$EMAIL" docker compose exec -T -e ADMIN_EMAIL auth-service \
    node src/createAdmin.js --password-stdin $RESET
fi
unset PW PW2
