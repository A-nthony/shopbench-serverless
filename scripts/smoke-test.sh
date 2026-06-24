#!/usr/bin/env bash
# Smoke test end-to-end del stack serverless desplegado en AWS.
# Ejecuta el flujo completo: register -> login -> create product -> list ->
# create order -> invoice -> reports/sales -> reports/top-products.
# Uso: API_BASE=https://<api-id>.execute-api.us-east-1.amazonaws.com bash scripts/smoke-test.sh
set -euo pipefail

API="${API_BASE:-https://evngncxjlk.execute-api.us-east-1.amazonaws.com}"
EMAIL="smoke+$(date +%s)@test.com"
PASS="Test1234"
PASS_COUNT=0
fail() { echo "  ✗ FALLO en '$1' (HTTP $2)"; exit 1; }
ok()   { echo "  ✓ $1 (HTTP $2${3:+, $3})"; PASS_COUNT=$((PASS_COUNT+1)); }

echo "API: $API"
echo "Usuario de prueba: $EMAIL"
echo

# 1) register
echo "[1/8] register"
RES=$(curl -s -w '\n%{http_code}' -X POST "$API/auth/register" -H 'Content-Type: application/json' \
  -d "{\"name\":\"Smoke\",\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
CODE=$(tail -n1 <<<"$RES"); BODY=$(sed '$d' <<<"$RES")
[ "$CODE" = "201" ] || fail "register" "$CODE"
TOKEN=$(sed -n 's/.*"token":"\([^"]*\)".*/\1/p' <<<"$BODY")
ok "register" "$CODE"

# 2) login
echo "[2/8] login"
RES=$(curl -s -w '\n%{http_code}' -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
CODE=$(tail -n1 <<<"$RES"); BODY=$(sed '$d' <<<"$RES")
[ "$CODE" = "200" ] || fail "login" "$CODE"
TOKEN=$(sed -n 's/.*"token":"\([^"]*\)".*/\1/p' <<<"$BODY")
ok "login" "$CODE"
AUTH="Authorization: Bearer $TOKEN"

# 3) create product
echo "[3/8] create product"
RES=$(curl -s -w '\n%{http_code}' -X POST "$API/products" -H 'Content-Type: application/json' -H "$AUTH" \
  -d '{"name":"Producto Smoke","description":"prueba","price":19.99,"category":"test","stock":50}')
CODE=$(tail -n1 <<<"$RES"); BODY=$(sed '$d' <<<"$RES")
[ "$CODE" = "201" ] || fail "create product" "$CODE"
PID=$(sed -n 's/.*"id":\([0-9]*\).*/\1/p' <<<"$BODY" | head -1)
ok "create product" "$CODE" "id=$PID"

# 4) list products
echo "[4/8] list products"
RES=$(curl -s -w '\n%{http_code}' "$API/products")
CODE=$(tail -n1 <<<"$RES")
[ "$CODE" = "200" ] || fail "list products" "$CODE"
ok "list products" "$CODE"

# 5) create order
echo "[5/8] create order"
RES=$(curl -s -w '\n%{http_code}' -X POST "$API/orders" -H 'Content-Type: application/json' -H "$AUTH" \
  -d "{\"items\":[{\"product_id\":$PID,\"quantity\":2}]}")
CODE=$(tail -n1 <<<"$RES"); BODY=$(sed '$d' <<<"$RES")
[ "$CODE" = "201" ] || fail "create order" "$CODE"
OID=$(sed -n 's/.*"id":\([0-9]*\).*/\1/p' <<<"$BODY" | head -1)
ok "create order" "$CODE" "id=$OID"

# 6) invoice (PDF)
echo "[6/8] invoice"
RES=$(curl -s -w '\n%{http_code}' -X POST "$API/orders/invoice" -H 'Content-Type: application/json' -H "$AUTH" \
  -d "{\"orderId\":$OID}")
CODE=$(tail -n1 <<<"$RES")
[ "$CODE" = "200" ] || fail "invoice" "$CODE"
ok "invoice" "$CODE"

# 7) reports/sales (requiere rango de fechas)
echo "[7/8] reports/sales"
TODAY=$(date +%F); WEEK_AGO=$(date -d '7 days ago' +%F 2>/dev/null || date -v-7d +%F)
RES=$(curl -s -w '\n%{http_code}' "$API/reports/sales?startDate=$WEEK_AGO&endDate=$TODAY" -H "$AUTH")
CODE=$(tail -n1 <<<"$RES")
[ "$CODE" = "200" ] || fail "reports/sales" "$CODE"
ok "reports/sales" "$CODE"

# 8) reports/top-products
echo "[8/8] reports/top-products"
RES=$(curl -s -w '\n%{http_code}' "$API/reports/top-products" -H "$AUTH")
CODE=$(tail -n1 <<<"$RES")
[ "$CODE" = "200" ] || fail "reports/top-products" "$CODE"
ok "reports/top-products" "$CODE"

echo
echo "===== SMOKE TEST OK: $PASS_COUNT/8 pasos ====="
