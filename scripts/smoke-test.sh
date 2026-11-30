#!/usr/bin/env bash
# End-to-end functional test through the gateway. Works for Docker Compose AND Kubernetes
# (for Kubernetes first run:  kubectl -n khyberone port-forward svc/gateway 8080:80 &).
# Usage: ./scripts/smoke-test.sh [BASE_URL]      (default http://localhost:8080)
set -uo pipefail
cd "$(dirname "$0")/.."
BASE="${1:-http://localhost:${GATEWAY_PORT:-8080}}"
[ -f .env ] && { set -a; . ./.env; set +a; }
ADMIN_EMAIL="${ADMIN_EMAIL:-}"
if [ -z "$ADMIN_EMAIL" ] || [ -z "${ADMIN_PASSWORD:-}" ]; then
  echo "The admin part of this test needs an administrator: set ADMIN_EMAIL and ADMIN_PASSWORD in .env (or export them),"
  echo "or create one with ./scripts/create-admin.sh and export its credentials for this run."; exit 1
fi

command -v curl >/dev/null || { echo "curl is required"; exit 1; }
command -v python3 >/dev/null || { echo "python3 is required"; exit 1; }

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL  $1  ($2)"; FAIL=$((FAIL+1)); }
check() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "expected '$3', got '$2'"; fi; }
jget() { python3 -c 'import sys,json
try:
    d=json.load(sys.stdin)
    for k in sys.argv[1].split("."):
        d=d[int(k)] if isinstance(d,list) else d[k]
    print("" if d is None else d)
except Exception:
    print("")' "$1"; }
# req METHOD PATH [TOKEN] [JSON]  -> sets CODE and BODY
req() {
  local m="$1" p="$2" t="${3:-}" b="${4:-}"
  local args=(-s -m 30 -o /tmp/smoke_body.$$ -w '%{http_code}' -X "$m" -H 'Content-Type: application/json')
  [ -n "$t" ] && args+=(-H "Authorization: Bearer $t")
  [ -n "$b" ] && args+=(-d "$b")
  CODE=$(curl "${args[@]}" "$BASE$p"); BODY=$(cat /tmp/smoke_body.$$ 2>/dev/null)
}
trap 'rm -f /tmp/smoke_body.$$ /tmp/smoke_dl.$$' EXIT
rnd13() { python3 -c "import random;print(''.join(random.choice('0123456789') for _ in range(13)))"; }

echo "Smoke test against $BASE"
STAMP="$(date +%s)$RANDOM"
EMAIL="smoke$STAMP@example.com"; EMAIL2="other$STAMP@example.com"
CNIC1="$(rnd13)"; CNIC2="$(rnd13)"
PDF_B64="$(printf '%%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n' | base64 | tr -d '\n')"
GOOD_COMPLAINT='{"title":"Broken road near the bazaar","description":"The main road has had large potholes for two months.","category":"Road & Infrastructure","district":"Mardan"}'

echo "[gateway, frontend and branding]"
req GET /gateway/health;           check "gateway health" "$CODE" 200
req GET /;                         check "frontend served via gateway" "$CODE" 200
INDEX="$BODY"
echo "$INDEX" | grep -qi "<title>Citizen Services Portal</title>" && ok "page title is the portal name" || bad "page title" "unexpected <title>"
JS_PATH="$(echo "$INDEX" | grep -o '/assets/[^"]*\.js' | head -1)"
if [ -n "$JS_PATH" ]; then
  JS="$(curl -s -m 30 "$BASE$JS_PATH")"
  echo "$JS" | grep -qi "khyber *one" && bad "no project title anywhere in the frontend" "found 'KhyberOne' in $JS_PATH" || ok "no project title anywhere in the frontend bundle"
  echo "$JS" | grep -qi "FYP demo\|cloud-native citizen" && bad "no footer project label" "found old footer text" || ok "old footer text is gone"
else bad "frontend bundle found" "no /assets/*.js in index.html"; fi
req GET /internal/users;           check "/internal is not exposed" "$CODE" 404
req GET /api/nonexistent;          check "unknown API path -> 404" "$CODE" 404

echo "[mandatory authentication: protected operations reject anonymous users]"
for spec in "POST /api/complaints" "GET /api/complaints" "GET /api/citizen/identity" "POST /api/citizen/identity" "PUT /api/citizen/identity" \
            "GET /api/citizen/applications" "POST /api/citizen/applications" "GET /api/citizen/applications/1" "GET /api/citizen/applications/1/certificate" \
            "GET /api/citizen/family" "POST /api/citizen/family" "POST /api/documents" "GET /api/documents/1/download" \
            "GET /api/notifications/" "GET /api/users/me" "PUT /api/users/me" "GET /api/admin/dashboard" "GET /api/citizen/admin/identities"; do
  set -- $spec; req "$1" "$2" "" '{}'; check "$1 $2 without login -> 401" "$CODE" 401
done
req GET /api/citizen/identity "not.a.token"; check "garbage token -> 401" "$CODE" 401
echo "[public endpoints stay public]"
req GET /api/citizen/services;     check "service catalogue" "$CODE" 200
check "catalogue lists 11 services" "$(echo "$BODY" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["items"]))')" 11
req GET /api/complaints/meta;      check "complaint categories" "$CODE" 200
check "12 complaint categories" "$(echo "$BODY" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["categories"]))')" 12

echo "[sign up / sign in / sessions]"
req POST /api/auth/register "" "{\"fullName\":\"Smoke Tester\",\"email\":\"$EMAIL\",\"password\":\"Passw0rd123\",\"district\":\"Mardan\"}"
check "register citizen" "$CODE" 201
req POST /api/auth/register "" "{\"fullName\":\"Smoke Tester\",\"email\":\"$EMAIL\",\"password\":\"Passw0rd123\"}"; check "duplicate email rejected" "$CODE" 409
req POST /api/auth/register "" '{"fullName":"X","email":"bad","password":"1"}';  check "invalid registration rejected" "$CODE" 400
req POST /api/auth/login "" "{\"email\":\"$EMAIL\",\"password\":\"wrong-password1\"}"; check "wrong password rejected" "$CODE" 401
req POST /api/auth/login "" "{\"email\":\"$EMAIL\",\"password\":\"Passw0rd123\"}"; check "login" "$CODE" 200
TOKEN=$(echo "$BODY" | jget token); [ -n "$TOKEN" ] && ok "token issued" || bad "token issued" "no token"
req GET /api/auth/me "$TOKEN";     check "/me with token" "$CODE" 200
req POST /api/auth/register "" "{\"fullName\":\"Other Person\",\"email\":\"$EMAIL2\",\"password\":\"Passw0rd123\"}"
TOKEN2=$(echo "$BODY" | jget token); [ -n "$TOKEN2" ] && ok "second citizen registered" || bad "second citizen" "$BODY"
req GET /api/users/me "$TOKEN";    check "get profile" "$CODE" 200
req PUT /api/users/me "$TOKEN" '{"fullName":"Smoke Tester","phone":"+92 300 1234567","district":"Swat","address":"Main road"}'; check "update profile" "$CODE" 200

echo "[citizen identity]"
req GET /api/citizen/identity "$TOKEN"; check "no identity yet" "$(echo "$BODY" | jget identity)" ""
req POST /api/citizen/applications "$TOKEN" '{"type":"birth_registration","data":{}}'; check "application without identity -> 409" "$CODE" 409
check "gate code IDENTITY_REQUIRED" "$(echo "$BODY" | jget code)" IDENTITY_REQUIRED
req POST /api/citizen/identity "$TOKEN" '{"cnic":"123","fullName":"A"}'; check "invalid identity -> 400" "$CODE" 400
IDN="{\"cnic\":\"$CNIC1\",\"fullName\":\"Smoke Tester\",\"fatherName\":\"Test Father\",\"dateOfBirth\":\"1990-01-01\",\"gender\":\"Male\",\"maritalStatus\":\"Married\",\"address\":\"House 5, Street 2, Mardan\",\"district\":\"Mardan\"}"
req POST /api/citizen/identity "$TOKEN" "$IDN"; check "register identity" "$CODE" 201
IDN_ID=$(echo "$BODY" | jget identity.id); check "identity starts as pending" "$(echo "$BODY" | jget identity.status)" pending
req POST /api/citizen/identity "$TOKEN" "$IDN"; check "second identity for same user -> 409" "$CODE" 409
req POST /api/citizen/identity "$TOKEN2" "${IDN/Smoke Tester/Other Person}"; check "same CNIC on another account -> 409" "$CODE" 409
req POST /api/citizen/applications "$TOKEN" '{"type":"domicile_certificate","data":{}}'; check "certificate blocked until identity verified" "$CODE" 409
check "gate code IDENTITY_NOT_VERIFIED" "$(echo "$BODY" | jget code)" IDENTITY_NOT_VERIFIED
req GET /api/citizen/identity "$TOKEN2"; check "other user sees none of it" "$(echo "$BODY" | jget identity)" ""

echo "[staff login (separate from citizen login)]"
req POST /api/auth/admin/login "" "{\"email\":\"$EMAIL\",\"password\":\"Passw0rd123\"}"; check "citizen cannot use the staff login -> 401" "$CODE" 401
req POST /api/auth/admin/login "" "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"definitely-wrong-1\"}"; check "wrong administrator password -> 401" "$CODE" 401
req POST /api/auth/admin/login "" "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}"; check "administrator signs in" "$CODE" 200
check "role is admin" "$(echo "$BODY" | jget user.role)" admin
ATOKEN=$(echo "$BODY" | jget token)

echo "[admin dashboard and identity review]"
req GET /api/citizen/admin/identities "$TOKEN"; check "citizen cannot list identity requests -> 403" "$CODE" 403
req GET "/api/citizen/admin/identities/$IDN_ID" "$TOKEN"; check "citizen cannot open a review record -> 403" "$CODE" 403
req PATCH "/api/citizen/admin/identities/$IDN_ID/status" "$TOKEN" '{"status":"verified"}'; check "citizen cannot approve their own identity -> 403" "$CODE" 403
req GET /api/citizen/identity "$TOKEN"; check "...and it is still pending" "$(echo "$BODY" | jget identity.status)" pending
req GET /api/admin/dashboard "$ATOKEN"; check "admin dashboard" "$CODE" 200
PENDING_BEFORE=$(echo "$BODY" | jget applications.identities.pending)
[ "$PENDING_BEFORE" -ge 1 ] 2>/dev/null && ok "dashboard counts pending identities ($PENDING_BEFORE)" || bad "dashboard pending count" "$BODY"
req GET "/api/citizen/admin/identities?status=pending" "$ATOKEN"; check "admin lists pending requests" "$CODE" 200
echo "$BODY" | grep -q "\"id\":$IDN_ID" && ok "the new request is in the pending queue" || bad "pending queue" "request $IDN_ID not listed"
echo "$BODY" | grep -q "$CNIC1" && bad "list view hides the full CNIC" "CNIC visible in list" || ok "list view shows a masked CNIC only"
echo "$BODY" | grep -q "House 5, Street 2" && bad "list view hides the address" "address in list" || ok "list view hides the address"
req GET "/api/citizen/admin/identities/$IDN_ID" "$ATOKEN"; check "admin opens the full request" "$CODE" 200
check "detail shows the submitted CNIC" "$(echo "$BODY" | jget identity.cnic)" "$CNIC1"
check "detail shows the address" "$(echo "$BODY" | jget identity.address)" "House 5, Street 2, Mardan"
echo "[reject without a reason -> citizen sees it -> resubmit -> approve]"
req PATCH "/api/citizen/admin/identities/$IDN_ID/status" "$ATOKEN" '{"status":"maybe"}'; check "invalid decision -> 400" "$CODE" 400
req PATCH "/api/citizen/admin/identities/$IDN_ID/status" "$ATOKEN" '{"status":"rejected"}'; check "reject with no reason (reason is optional)" "$CODE" 200
check "saved as rejected" "$(echo "$BODY" | jget identity.status)" rejected
req GET /api/citizen/identity "$TOKEN"; check "citizen immediately sees: rejected" "$(echo "$BODY" | jget identity.status)" rejected
req PATCH "/api/citizen/admin/identities/$IDN_ID/status" "$ATOKEN" '{"status":"verified"}'; check "a decided request cannot be decided twice -> 409" "$CODE" 409
req PUT /api/citizen/identity "$TOKEN" "$IDN"; check "citizen corrects and resubmits" "$CODE" 200
check "back to pending" "$(echo "$BODY" | jget identity.status)" pending
req PATCH "/api/citizen/admin/identities/$IDN_ID/status" "$ATOKEN" '{"status":"rejected","remarks":"CNIC photo is unreadable"}'; check "reject WITH a reason" "$CODE" 200
req GET /api/citizen/identity "$TOKEN"; check "citizen sees the reason" "$(echo "$BODY" | jget identity.remarks)" "CNIC photo is unreadable"
req PUT /api/citizen/identity "$TOKEN" "$IDN"; check "resubmit again" "$CODE" 200
req PATCH "/api/citizen/admin/identities/$IDN_ID/status" "$ATOKEN" '{"status":"verified","remarks":"All details match"}'; check "admin approves" "$CODE" 200
check "saved as verified (approved)" "$(echo "$BODY" | jget identity.status)" verified
req GET /api/citizen/identity "$TOKEN"; check "citizen immediately sees: verified" "$(echo "$BODY" | jget identity.status)" verified
req GET /api/admin/dashboard "$ATOKEN"; [ "$(echo "$BODY" | jget applications.identities.verified)" -ge 1 ] 2>/dev/null && ok "dashboard counts approved identities" || bad "dashboard approved count" "$BODY"
req PUT /api/citizen/identity "$TOKEN" "$IDN"; check "verified identity cannot be edited directly -> 403" "$CODE" 403

echo "[family records]"
req POST /api/citizen/applications "$TOKEN" '{"type":"family_registration","data":{"headOfFamily":"Smoke Tester","address":"House 5, Mardan"}}'
check "family certificate needs members first -> 409" "$CODE" 409
req POST /api/citizen/family "$TOKEN" '{"fullName":"Sana Tester","relation":"Spouse","dateOfBirth":"1992-03-04","gender":"Female"}'; check "add family member" "$CODE" 201
MEMBER=$(echo "$BODY" | jget member.id)
req GET /api/citizen/family "$TOKEN";  check "list family" "$(echo "$BODY" | jget items.0.fullName)" "Sana Tester"
req DELETE "/api/citizen/family/$MEMBER" "$TOKEN2"; check "other user cannot delete the member" "$CODE" 404

echo "[documents]"
req POST /api/documents "$TOKEN" '{"filename":"x.exe","contentType":"application/x-msdownload","data":"AAAA"}'; check "disallowed file type -> 400" "$CODE" 400
req POST /api/documents "$TOKEN" "{\"filename\":\"fake.png\",\"contentType\":\"image/png\",\"data\":\"$PDF_B64\"}"; check "spoofed content -> 400" "$CODE" 400
req POST /api/documents "$TOKEN" "{\"filename\":\"evidence.pdf\",\"contentType\":\"application/pdf\",\"data\":\"$PDF_B64\"}"; check "upload PDF" "$CODE" 201
DOC1=$(echo "$BODY" | jget document.id)
req POST /api/documents "$TOKEN" "{\"filename\":\"bill.pdf\",\"contentType\":\"application/pdf\",\"data\":\"$PDF_B64\"}"; DOC2=$(echo "$BODY" | jget document.id)
req POST /api/documents "$TOKEN2" "{\"filename\":\"theirs.pdf\",\"contentType\":\"application/pdf\",\"data\":\"$PDF_B64\"}"; DOC_OTHER=$(echo "$BODY" | jget document.id)

echo "[complaints: 12 categories + attachment]"
n=0
while IFS= read -r CAT; do
  req POST /api/complaints "$TOKEN" "{\"title\":\"Issue regarding $CAT\",\"description\":\"A detailed description of the problem.\",\"category\":\"$CAT\",\"district\":\"Mardan\"}"
  [ "$CODE" = 201 ] && n=$((n+1))
done <<'CATS'
Municipal & Sanitation
Electricity & Water Supply
Gas & Utility
Road & Infrastructure
Public Health & Hospitals
Education & Schools
Law & Public Safety
Government Employee Misconduct
Corruption & Administrative Issues
Land & Property Disputes
Transportation
Other General Complaints
CATS
check "complaints accepted in all 12 categories" "$n" 12
req POST /api/complaints "$TOKEN" '{"title":"Old category","description":"Detailed description here.","category":"Health","district":"Mardan"}'; check "retired category rejected" "$CODE" 400
req POST /api/complaints "$TOKEN" '{"title":"x"}'; check "invalid complaint -> 400" "$CODE" 400
req POST /api/complaints "$TOKEN" "${GOOD_COMPLAINT%\}},\"attachmentIds\":[$DOC_OTHER]}"; check "cannot attach another user's file -> 400" "$CODE" 400
req POST /api/complaints "$TOKEN" "${GOOD_COMPLAINT%\}},\"attachmentIds\":[$DOC1]}"; check "create complaint with attachment" "$CODE" 201
CID=$(echo "$BODY" | jget complaint.id); TID=$(echo "$BODY" | jget complaint.trackingId)
[ -n "$TID" ] && ok "tracking id generated ($TID)" || bad "tracking id" "empty"
req GET "/api/documents?ownerType=complaint&ownerId=$CID" "$TOKEN"; check "attachment visible to owner" "$(echo "$BODY" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["items"]))')" 1
req GET "/api/documents?ownerType=complaint&ownerId=$CID" "$TOKEN2"; check "attachment hidden from others" "$(echo "$BODY" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["items"]))')" 0
CODE=$(curl -s -m 30 -o /tmp/smoke_dl.$$ -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$BASE/api/documents/$DOC1/download"); check "owner downloads the file" "$CODE" 200
head -c 5 /tmp/smoke_dl.$$ | grep -q '%PDF-' && ok "downloaded file content is intact" || bad "download content" "not a PDF"
CODE=$(curl -s -m 30 -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TOKEN2" "$BASE/api/documents/$DOC1/download"); check "other user cannot download it -> 404" "$CODE" 404
req GET "/api/complaints/$CID" "$TOKEN"; check "complaint detail" "$CODE" 200
req GET "/api/complaints/$CID" "$TOKEN2"; check "other user cannot open it -> 404" "$CODE" 404
req GET "/api/complaints/track/$TID";   check "public complaint tracking" "$CODE" 200
check "tracking hides personal data" "$(echo "$BODY" | jget complaint.userEmail)" ""
req GET /api/complaints "$TOKEN2";      check "other user's list is empty" "$(echo "$BODY" | jget total)" 0

echo "[applications]"
req POST /api/citizen/applications "$TOKEN" '{"type":"nonsense","data":{}}'; check "unknown service -> 400" "$CODE" 400
req POST /api/citizen/applications "$TOKEN" '{"type":"death_registration","data":{"deceasedName":"Gul Khan","dateOfDeath":"2999-01-01","placeOfDeath":"Mardan","cause":"Natural causes","relation":"Son"}}'; check "future date of death -> 400" "$CODE" 400
DOM='{"district":"Mardan","yearsOfResidence":30,"address":"House 5, Street 2, Mardan","purpose":"University admission"}'
req POST /api/citizen/applications "$TOKEN" "{\"type\":\"domicile_certificate\",\"data\":$DOM,\"attachmentIds\":[$DOC2]}"; check "apply: domicile certificate + attachment" "$CODE" 201
AID=$(echo "$BODY" | jget application.id); AREF=$(echo "$BODY" | jget application.referenceNo)
for spec in \
 'birth_registration|{"childName":"Zara Tester","dateOfBirth":"2026-05-01","gender":"Female","placeOfBirth":"Mardan","fatherName":"Smoke Tester","fatherCnic":"'$CNIC1'","motherName":"Sana Tester"}' \
 'death_registration|{"deceasedName":"Gul Khan","dateOfDeath":"2026-04-10","placeOfDeath":"Mardan","cause":"Natural causes","relation":"Son"}' \
 'marriage_registration|{"husbandName":"Smoke Tester","husbandCnic":"'$CNIC1'","wifeName":"Sana Tester","wifeCnic":"'$(rnd13)'","dateOfMarriage":"2015-06-01","placeOfMarriage":"Mardan"}' \
 'family_registration|{"headOfFamily":"Smoke Tester","address":"House 5, Mardan"}' \
 'residency_certificate|{"currentAddress":"House 5, Mardan","residingSince":"2010-01-01","purpose":"Bank account"}' \
 'character_certificate|{"purpose":"Employment","addressedTo":"ACME Pvt Ltd"}' \
 'income_certificate|{"occupation":"Teacher","monthlyIncome":85000,"purpose":"Scholarship"}' \
 'document_request|{"documentType":"Affidavit attestation","purpose":"Court filing","delivery":"Courier"}' \
 'citizenship_registration|{"basis":"By birth","birthPlace":"Mardan","motherName":"Bibi Jan","yearsOfResidence":34}'; do
  T="${spec%%|*}"; D="${spec#*|}"
  req POST /api/citizen/applications "$TOKEN" "{\"type\":\"$T\",\"data\":$D}"; check "apply: $T" "$CODE" 201
done
req GET /api/citizen/applications "$TOKEN"; check "applications listed" "$(echo "$BODY" | jget total)" 10
req GET "/api/citizen/applications/$AID" "$TOKEN"; check "application detail" "$CODE" 200
req GET "/api/citizen/applications/$AID" "$TOKEN2"; check "other user cannot open it -> 404" "$CODE" 404
req GET "/api/citizen/applications/$AID/certificate" "$TOKEN"; check "no certificate before approval -> 409" "$CODE" 409
req GET /api/citizen/applications "$TOKEN2"; check "other user sees no applications" "$(echo "$BODY" | jget total)" 0
req PATCH "/api/citizen/applications/$AID/status" "$TOKEN" '{"status":"approved"}'; check "citizen cannot approve -> 403" "$CODE" 403

echo "[admin workflow and certificates]"
req GET /api/admin/dashboard "$TOKEN"; check "citizen blocked from admin API -> 403" "$CODE" 403
req GET /api/admin/dashboard "$ATOKEN"; check "admin dashboard (again)" "$CODE" 200
[ "$(echo "$BODY" | jget applications.total)" -ge 10 ] 2>/dev/null && ok "dashboard counts applications" || bad "dashboard application counts" "$BODY"
req GET /api/admin/system "$ATOKEN";    check "system status" "$CODE" 200
check "all 7 services up" "$(echo "$BODY" | jget allUp)" "True"
req GET /api/admin/users "$ATOKEN";     check "admin lists users" "$CODE" 200
req GET "/api/citizen/applications?type=domicile_certificate" "$ATOKEN"; check "admin sees applications of all citizens" "$(echo "$BODY" | jget total)" 1
req PATCH "/api/citizen/applications/$AID/status" "$ATOKEN" '{"status":"info_required"}'; check "info request needs a reason" "$CODE" 400
req PATCH "/api/citizen/applications/$AID/status" "$ATOKEN" '{"status":"info_required","remarks":"Please clarify the purpose"}'; check "admin requests information" "$CODE" 200
req POST "/api/citizen/applications/$AID/respond" "$TOKEN" '{"message":"The purpose is university admission"}'; check "citizen responds" "$CODE" 200
check "back under review" "$(echo "$BODY" | jget application.status)" under_review
req PATCH "/api/citizen/applications/$AID/status" "$ATOKEN" '{"status":"approved","remarks":"All documents verified"}'; check "admin approves" "$CODE" 200
CERT=$(echo "$BODY" | jget application.certificateNo); [ -n "$CERT" ] && ok "certificate number issued ($CERT)" || bad "certificate number" "empty"
req PATCH "/api/citizen/applications/$AID/status" "$ATOKEN" '{"status":"rejected","remarks":"too late now"}'; check "approved applications are final -> 409" "$CODE" 409
req GET "/api/citizen/applications/$AID/certificate" "$TOKEN"; check "owner opens the certificate" "$CODE" 200
check "certificate lists the holder" "$(echo "$BODY" | jget certificate.holder.fullName)" "Smoke Tester"
req GET "/api/citizen/applications/$AID/certificate" "$TOKEN2"; check "other user cannot open it -> 404" "$CODE" 404
req GET "/api/citizen/track/$CERT"; check "public certificate verification" "$CODE" 200
check "certificate is valid" "$(echo "$BODY" | jget application.certificate.valid)" "True"
check "holder name is masked" "$(echo "$BODY" | jget application.holder)" "S*** T***"
echo "$BODY" | grep -q "$CNIC1\|$EMAIL" && bad "public verification leaks no personal data" "found CNIC/email" || ok "public verification leaks no personal data"
req GET "/api/citizen/track/$AREF"; check "public tracking by reference" "$CODE" 200
req POST /api/citizen/applications "$TOKEN" '{"type":"identity_correction","data":{"field":"fullName","newValue":"Muhammad Smoke Tester","reason":"Missing first name on record"}}'; check "apply: identity correction" "$CODE" 201
CORR=$(echo "$BODY" | jget application.id)
req PATCH "/api/citizen/applications/$CORR/status" "$ATOKEN" '{"status":"approved","remarks":"Evidence checked"}'; check "approve correction" "$CODE" 200
req GET /api/citizen/identity "$TOKEN"; check "correction applied to the identity record" "$(echo "$BODY" | jget identity.fullName)" "Muhammad Smoke Tester"

echo "[notifications]"
sleep 2
req GET /api/notifications/ "$TOKEN"; check "list notifications" "$CODE" 200
N=$(echo "$BODY" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["items"]))'); [ "$N" -ge 5 ] && ok "citizen received notifications for identity, complaints and applications ($N)" || bad "notifications" "got $N"
req POST /api/notifications/read-all "$TOKEN"; check "mark all read" "$CODE" 200
req GET /api/notifications/ "$TOKEN"; check "unread now 0" "$(echo "$BODY" | jget unread)" 0

echo
echo "Result: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
