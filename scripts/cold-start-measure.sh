#!/usr/bin/env bash
# Medición de cold start de las Lambdas (Fase 11.2, enfoque práctico 11.2.2).
#
# Para cada función y cada repetición:
#   1) Cambia la `--description` de la función -> Lambda recrea el entorno de
#      ejecución, invalidando cualquier contenedor warm (sin tocar las variables
#      de entorno, que `--environment` reemplazaría por completo).
#   2) Espera a que la actualización termine (LastUpdateStatus=Successful).
#   3) Invoca la función una vez con `--log-type Tail`, que devuelve el bloque de
#      logs incluyendo la línea REPORT con `Init Duration` (el cold start real).
#   4) Registra el Init Duration (ms) y la latencia cliente de la invocación.
#
# La validez del payload no importa: `Init Duration` se emite ANTES del handler,
# así que aunque el handler devuelva 4xx el arranque en frío se mide igual.
#
# Resultado: k6/results/serverless-cold-start.json
# Uso: AWS_PROFILE=shopbench bash scripts/cold-start-measure.sh [REPS]
set -euo pipefail

PROFILE="${AWS_PROFILE:-shopbench}"
REGION="${AWS_REGION:-us-east-1}"
REPS="${1:-5}"
PREFIX="shopbench-serverless-dev"
P=(--profile "$PROFILE" --region "$REGION")
OUT="k6/results/serverless-cold-start.json"
TMP=$(mktemp -d)

FUNCS=(
  auth-register auth-login auth-me
  catalog-list catalog-get catalog-search catalog-create
  catalog-bulk-presign catalog-bulk
  orders-create orders-get orders-list orders-invoice
  reports-sales reports-top
)

mkdir -p "$(dirname "$OUT")"
echo "Medición de cold start: ${#FUNCS[@]} funciones x $REPS repeticiones"
echo "{}" > "$TMP/acc.json"

for fn in "${FUNCS[@]}"; do
  FULL="${PREFIX}-${fn}"
  echo "==> $FULL"
  inits="[]"; invokes="[]"
  for r in $(seq 1 "$REPS"); do
    # 1) forzar recreación del entorno (cold start en la próxima invocación)
    aws lambda update-function-configuration --function-name "$FULL" \
      --description "cold-start-run $(date +%s)-$r" "${P[@]}" >/dev/null
    aws lambda wait function-updated --function-name "$FULL" "${P[@]}"

    # 2) invocar midiendo latencia cliente
    t0=$(date +%s.%N)
    LOG=$(aws lambda invoke --function-name "$FULL" --log-type Tail \
      --payload '{}' --cli-binary-format raw-in-base64-out \
      "$TMP/out.json" "${P[@]}" --query 'LogResult' --output text 2>/dev/null | base64 -d || true)
    t1=$(date +%s.%N)
    client_ms=$(echo "($t1 - $t0) * 1000" | bc | cut -d. -f1)

    # 3) extraer Init Duration del REPORT
    init_ms=$(echo "$LOG" | grep -oE 'Init Duration: [0-9.]+ ms' | grep -oE '[0-9.]+' | head -1)
    [ -z "$init_ms" ] && init_ms="null"
    echo "    rep $r: init=${init_ms}ms  cliente=${client_ms}ms"

    inits=$(echo "$inits" | jq ". + [${init_ms}]")
    invokes=$(echo "$invokes" | jq ". + [${client_ms}]")
  done

  # estadísticas (sobre Init Duration, descartando nulls)
  stats=$(echo "$inits" | jq '
    map(select(. != null)) | sort as $s |
    { n: length,
      avg: (if length>0 then (add/length) else null end),
      median: (if length>0 then $s[(length/2|floor)] else null end),
      p95: (if length>0 then $s[((length*0.95)-1|floor|if .<0 then 0 else . end)] else null end),
      min: (if length>0 then $s[0] else null end),
      max: (if length>0 then $s[length-1] else null end) }')

  jq --arg fn "$fn" --argjson inits "$inits" --argjson invokes "$invokes" \
     --argjson stats "$stats" \
     '.[$fn] = { init_duration_ms: $inits, client_ms: $invokes, stats: $stats }' \
     "$TMP/acc.json" > "$TMP/acc2.json" && mv "$TMP/acc2.json" "$TMP/acc.json"
done

jq --arg ts "$(date -u +%FT%TZ)" --argjson reps "$REPS" \
   '{ measured_at: $ts, reps: $reps, metric: "Init Duration (cold start) en ms", functions: . }' \
   "$TMP/acc.json" > "$OUT"

echo
echo "===== Cold start medido. Resultados en $OUT ====="
jq -r '.functions | to_entries[] | "\(.key): avg=\(.value.stats.avg)ms median=\(.value.stats.median)ms p95=\(.value.stats.p95)ms"' "$OUT"
rm -rf "$TMP"
