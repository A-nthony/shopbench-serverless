#!/usr/bin/env bash
# Ejecuta la suite de mediciones de Fase 11.3 en orden: 1 -> 2 -> 3 -> cold-start -> 4.
# Esc.4 al final porque inserta ~50k productos y ensucia la BD.
# Uso: AWS_PROFILE=shopbench BASE_URL=https://... bash scripts/run-phase11.sh
set -uo pipefail

cd "$(dirname "$0")/.."
export BASE_URL="${BASE_URL:-https://evngncxjlk.execute-api.us-east-1.amazonaws.com}"
RES=k6/results
mkdir -p "$RES"

run_scenario() {
  local n="$1" file="$2"
  echo "############################################################"
  echo "### Escenario $n  ($(date +%H:%M:%S))"
  echo "############################################################"
  k6 run --summary-export="$RES/serverless-scenario-${n}.json" \
    "k6/scenarios/$file" 2>&1 | tee "$RES/serverless-scenario-${n}.log"
  echo "### Escenario $n FIN ($(date +%H:%M:%S))"
}

run_scenario 1 scenario-1-low.js
run_scenario 2 scenario-2-medium.js
run_scenario 3 scenario-3-high.js

echo "############################################################"
echo "### Cold start ($(date +%H:%M:%S))"
echo "############################################################"
bash scripts/cold-start-measure.sh 5 2>&1 | tee "$RES/serverless-cold-start.log"

run_scenario 4 scenario-4-bulk.js

echo
echo "================= FASE 11.3 COMPLETA ($(date +%H:%M:%S)) ================="
ls -la "$RES"/serverless-*.json
