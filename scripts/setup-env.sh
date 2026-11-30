#!/usr/bin/env bash
# Creates .env with freshly generated secrets if it does not exist yet. Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo ".env already exists - leaving it untouched."
  exit 0
fi

rand() { head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n' | head -c "$1"; }

cat > .env <<ENVEOF
POSTGRES_USER=khyberone
POSTGRES_PASSWORD=$(rand 32)
JWT_SECRET=$(rand 64)
INTERNAL_API_KEY=$(rand 48)
ADMIN_EMAIL=admin@khyberone.local
ADMIN_PASSWORD=P$(rand 16)x7
GATEWAY_PORT=8080
ENVEOF
chmod 600 .env
echo "Created .env with generated secrets."
echo "Administrator account (created on first start): $(grep ^ADMIN_EMAIL .env | cut -d= -f2)"
echo "Its randomly generated password is in .env (ADMIN_PASSWORD). Staff sign-in page: /admin/login"
echo "Add more administrators any time with: ./scripts/create-admin.sh"
