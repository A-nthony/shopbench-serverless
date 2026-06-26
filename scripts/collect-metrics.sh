#!/usr/bin/env bash
# Fase 12.1 — extrae métricas lado-servidor por función desde CloudWatch y
# Lambda Insights para la ventana de las corridas de Fase 11. No necesita la
# infra encendida (CloudWatch retiene las métricas).
#
# Uso: AWS_PROFILE=shopbench bash scripts/collect-metrics.sh "2026-06-25T14:00:00Z" "2026-06-25T15:10:00Z"
set -uo pipefail

PROFILE="${AWS_PROFILE:-shopbench}"; REGION="${AWS_REGION:-us-east-1}"
START="${1:?inicio ISO requerido}"; END="${2:?fin ISO requerido}"
P=(--profile "$PROFILE" --region "$REGION")
PREFIX="shopbench-serverless-dev"
OUT="k6/results/serverless-server-metrics.json"
TMP=$(mktemp -d)

FUNCS=(auth-register auth-login auth-me catalog-list catalog-get catalog-search
  catalog-create catalog-bulk-presign catalog-bulk orders-create orders-get
  orders-list orders-invoice reports-sales reports-top)

# memoria provisionada por función (de la config desplegada)
declare -A MEM
while read -r name mem; do MEM["$name"]=$mem; done < <(
  aws lambda list-functions "${P[@]}" \
    --query "Functions[?starts_with(FunctionName,'${PREFIX}-')].[FunctionName,MemorySize]" \
    --output text | sed "s/${PREFIX}-//")

echo "{}" > "$TMP/acc.json"
PERIOD=4200  # cubre la ventana en un solo datapoint agregado

cwl() { # namespace metric stat dims...
  aws cloudwatch get-metric-statistics --namespace "$1" --metric-name "$2" \
    --start-time "$START" --end-time "$END" --period "$PERIOD" --statistics "$3" \
    --dimensions "${@:4}" "${P[@]}" --query "Datapoints[0].$3" --output text 2>/dev/null
}

for fn in "${FUNCS[@]}"; do
  full="${PREFIX}-${fn}"
  D=(Name=FunctionName,Value="$full")
  invocations=$(cwl AWS/Lambda Invocations Sum "${D[@]}")
  dur_avg=$(cwl AWS/Lambda Duration Average "${D[@]}")
  dur_max=$(cwl AWS/Lambda Duration Maximum "${D[@]}")
  errors=$(cwl AWS/Lambda Errors Sum "${D[@]}")
  throttles=$(cwl AWS/Lambda Throttles Sum "${D[@]}")
  # Lambda Insights usa la dimensión function_name (no FunctionName)
  DI=(Name=function_name,Value="$full")
  mem_used=$(cwl LambdaInsights used_memory_max Maximum "${DI[@]}")
  cpu=$(cwl LambdaInsights cpu_total_time Average "${DI[@]}")
  prov=${MEM[$fn]:-null}

  for v in invocations dur_avg dur_max errors throttles mem_used cpu; do
    [ "${!v}" = "None" ] && eval "$v=null"
  done

  echo "  $fn: inv=$invocations dur_avg=${dur_avg}ms mem_used=${mem_used}MB / prov=${prov}MB"
  jq --arg fn "$fn" \
     --argjson inv "${invocations:-null}" --argjson davg "${dur_avg:-null}" \
     --argjson dmax "${dur_max:-null}" --argjson err "${errors:-null}" \
     --argjson thr "${throttles:-null}" --argjson mused "${mem_used:-null}" \
     --argjson cpu "${cpu:-null}" --argjson prov "${prov:-null}" \
     '.[$fn]={invocations:$inv,duration_avg_ms:$davg,duration_max_ms:$dmax,errors:$err,throttles:$thr,mem_provisioned_mb:$prov,mem_used_max_mb:$mused,cpu_total_time_ms:$cpu,mem_util_pct:(if $mused!=null and $prov!=null and $prov>0 then ($mused/$prov*100) else null end)}' \
     "$TMP/acc.json" > "$TMP/a2.json" && mv "$TMP/a2.json" "$TMP/acc.json"
done

jq --arg s "$START" --arg e "$END" '{window:{start:$s,end:$e},functions:.}' "$TMP/acc.json" > "$OUT"
echo "=> $OUT"
rm -rf "$TMP"
