# Gestión de costos — shopbench-serverless

Región: `us-east-1` · Perfil CLI: `shopbench` · Cuenta: `051918171523`

## Qué cuesta y qué cubre el Free Tier

| Recurso | Free Tier (primeros 12 meses) | Costo si NO cubierto |
|---|---|---|
| RDS `db.t3.micro` (PostgreSQL) | 750 h/mes | ~USD 0.017/h |
| ElastiCache `cache.t3.micro` (Redis) | 750 h/mes | ~USD 0.017/h |
| **RDS Proxy** | ❌ No cubierto | **~USD 0.015/h ≈ USD 11/mes** si se deja encendido |
| Secrets Manager | ❌ No cubierto | ~USD 0.40/mes por secret |
| Lambda / API Gateway / CloudWatch | Sí (1M req, 5GB logs) | Marginal en pruebas |

> El mayor costo recurrente es **RDS Proxy**, que se factura por hora mientras exista,
> aunque RDS esté detenido. Para ahorrar entre sesiones largas, conviene **eliminar el proxy**
> y recrearlo (ver scripts), no solo detener RDS.

## Procedimiento apagar/encender entre sesiones

- **RDS:** se puede **detener** (`stop`, no `terminate`). AWS lo reinicia automáticamente a
  los 7 días. Detener conserva datos y configuración.
- **ElastiCache:** **no se puede pausar**. Para ahorrar hay que **eliminar** el cluster
  (opcionalmente con snapshot) y recrearlo. En este experimento el dataset de cache es
  reconstruible, así que se elimina sin snapshot.
- **RDS Proxy:** se factura por hora siempre. Para ahorro real, **eliminarlo** y recrearlo.
- **Secrets Manager / Security Groups / IAM:** costo nulo o marginal; se dejan creados.

## Scripts

- `scripts/aws-stop-all.sh` — detiene RDS y elimina ElastiCache + RDS Proxy (máximo ahorro).
- `scripts/aws-start-all.sh` — arranca RDS, recrea ElastiCache y RDS Proxy.

> Tras `aws-start-all.sh`, los endpoints de Redis y del Proxy pueden cambiar.
> Re-verificar `infra/aws-resources.md` y las env vars de despliegue.

## Alarma de billing

- CloudWatch alarm `shopbench-billing-over-10usd` (namespace `AWS/Billing`, umbral USD 10).
- Notifica al topic SNS `shopbench-billing-alerts` → email (confirmar suscripción una vez).
