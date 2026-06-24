# AWS Account Status

**Fecha:** 2026-06-23 (actualizado tras Fase 1)
**Cuenta ID:** 051918171523
**Usuario IAM:** shopbench-deploy

## Plan de cuenta

- **Tipo:** **Paid plan** (actualizado desde Free plan el 2026-06-23).
- **Motivo del upgrade:** el Free plan bloquea RDS Proxy (`FreeTierRestrictionError`),
  necesario para el diseño serverless del experimento. Ver `docs/rds-proxy-rationale.md`.
- **Créditos:** USD 100 + hasta USD 100 adicionales (cuenta nueva, upgrade dentro de los 6 meses).
  Cubren el costo de RDS Proxy y demás servicios fuera de Free Tier.

## Free Tier y costos

- **Free Tier (12 meses) cubre:** RDS db.t3.micro (750 h/mes), ElastiCache cache.t3.micro
  (750 h/mes), Lambda (1M req/mes), API Gateway (1M req/mes), CloudWatch (5GB logs, 10 alarmas), S3 (5GB).
- **No cubierto por Free Tier (sale de los créditos):**
  - **RDS Proxy:** ~USD 0.03/h (2 vCPU × USD 0.015) mientras exista. Borrar entre sesiones
    con `scripts/aws-stop-all.sh` para minimizar gasto.
  - **Secrets Manager:** ~USD 0.40/mes por secret.
- **Riesgo del Paid plan:** ya no hay tope automático de gasto. Mitigado con alarma de billing.

## Alarma de billing

- CloudWatch alarm `shopbench-billing-over-10usd` (AWS/Billing, umbral USD 10).
- SNS topic `shopbench-billing-alerts` → email (suscripción confirmada).

Ver `infra/aws-resources.md` para IDs y endpoints, y `docs/cost-management.md` para apagar/encender.
