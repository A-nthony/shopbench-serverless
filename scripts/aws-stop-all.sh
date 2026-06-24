#!/usr/bin/env bash
# Detiene/elimina la infraestructura de pago para minimizar costo entre sesiones.
# - RDS: stop (conserva datos; AWS lo reinicia solo a los 7 días).
# - RDS Proxy: delete (se factura por hora siempre; recrear con aws-start-all.sh).
# - ElastiCache: delete (no se puede pausar; dataset reconstruible, sin snapshot).
set -euo pipefail

PROFILE="${AWS_PROFILE:-shopbench}"
REGION="${AWS_REGION:-us-east-1}"
P=(--profile "$PROFILE" --region "$REGION")

echo "==> Eliminando RDS Proxy shopbench-proxy (si existe)..."
aws rds delete-db-proxy --db-proxy-name shopbench-proxy "${P[@]}" >/dev/null 2>&1 \
  && echo "    proxy en eliminación" || echo "    proxy no existe / ya eliminado"

echo "==> Eliminando ElastiCache shopbench-redis (si existe)..."
aws elasticache delete-cache-cluster --cache-cluster-id shopbench-redis "${P[@]}" >/dev/null 2>&1 \
  && echo "    redis en eliminación" || echo "    redis no existe / ya eliminado"

echo "==> Deteniendo RDS shopbench-db (si está available)..."
STATUS=$(aws rds describe-db-instances --db-instance-identifier shopbench-db "${P[@]}" \
  --query 'DBInstances[0].DBInstanceStatus' --output text 2>/dev/null || echo "absent")
if [ "$STATUS" = "available" ]; then
  aws rds stop-db-instance --db-instance-identifier shopbench-db "${P[@]}" >/dev/null
  echo "    RDS deteniéndose"
else
  echo "    RDS en estado '$STATUS' — no se detiene"
fi

echo "==> Listo. Recursos de pago detenidos/eliminados."
