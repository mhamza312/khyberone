#!/usr/bin/env bash
# Basic load / scalability test using only curl + xargs.
# Usage: ./scripts/loadtest.sh [BASE_URL] [TOTAL_REQUESTS] [CONCURRENCY]
# Watch autoscaling in another terminal (Kubernetes):  kubectl -n khyberone get hpa,pods -w
set -uo pipefail
cd "$(dirname "$0")/.."
BASE="${1:-http://localhost:${GATEWAY_PORT:-8080}}"
TOTAL="${2:-2000}"
CONC="${3:-40}"
[ -f .env ] && { set -a; . ./.env; set +a; }

EMAIL="load$(date +%s)$RANDOM@example.com"
TOKEN=$(curl -s -X POST "$BASE/api/auth/register" -H 'Content-Type: application/json' \
  -d "{\"fullName\":\"Load Tester\",\"email\":\"$EMAIL\",\"password\":\"Passw0rd123\"}" \
  | python3 -c 'import sys,json; print(json.load(sys.stdin).get("token",""))')
[ -n "$TOKEN" ] || { echo "Could not register a test user - is the stack up at $BASE ?"; exit 1; }

echo "Load test: $TOTAL requests, concurrency $CONC, target $BASE"
echo "Mix: authenticated complaint listing (DB read) + gateway health + public tracking"
START=$(date +%s.%N)
seq "$TOTAL" | xargs -P "$CONC" -I{} sh -c '
  case $(( {} % 3 )) in
    0) curl -s -o /dev/null -m 20 -w "%{http_code}\n" -H "Authorization: Bearer '"$TOKEN"'" "'"$BASE"'/api/complaints?limit=20" ;;
    1) curl -s -o /dev/null -m 20 -w "%{http_code}\n" "'"$BASE"'/gateway/health" ;;
    2) curl -s -o /dev/null -m 20 -w "%{http_code}\n" "'"$BASE"'/api/complaints/track/KP-2026-000000" ;;
  esac' > /tmp/loadtest_codes.$$
END=$(date +%s.%N)

ELAPSED=$(python3 -c "print(round($END-$START,2))")
RPS=$(python3 -c "print(round($TOTAL/max($END-$START,0.001),1))")
echo
echo "Elapsed: ${ELAPSED}s   Throughput: ${RPS} req/s"
echo "HTTP status distribution (200 = ok, 404 = expected for the unknown tracking id):"
sort /tmp/loadtest_codes.$$ | uniq -c | sort -rn
BAD=$(grep -v -E '^(200|404)$' /tmp/loadtest_codes.$$ | wc -l)
rm -f /tmp/loadtest_codes.$$
echo "Unexpected responses (not 200/404): $BAD"
[ "$BAD" -eq 0 ]
