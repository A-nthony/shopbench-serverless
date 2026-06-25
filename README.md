# ShopBench Serverless

Tercera arquitectura del caso de estudio experimental para tesis de comparación de arquitecturas cloud (monolito vs microservicios vs serverless).

## 14 Lambdas

| Lambda | Endpoint | Memoria | Timeout |
|--------|----------|---------|---------|
| auth-register | POST /auth/register | 512 MB | 10s |
| auth-login | POST /auth/login | 512 MB | 10s |
| auth-me | GET /auth/me | 256 MB | 5s |
| catalog-list | GET /products | 256 MB | 5s |
| catalog-get | GET /products/:id | 256 MB | 5s |
| catalog-search | GET /products/search | 512 MB | 10s |
| catalog-create | POST /products | 512 MB | 10s |
| catalog-bulk | POST /products/bulk | 1024 MB | 60s |
| orders-create | POST /orders | 1024 MB | 30s |
| orders-get | GET /orders/:id | 256 MB | 5s |
| orders-list | GET /orders/user/:userId | 512 MB | 10s |
| orders-invoice | POST /orders/invoice | 1024 MB | 30s |
| reports-sales | GET /reports/sales | 1024 MB | 30s |
| reports-top | GET /reports/top-products | 1024 MB | 30s |

## Requisitos AWS

- Cuenta AWS activa
- AWS CLI configurado con perfil `shopbench`
- Serverless Framework v3
- Node.js 20 LTS
- RDS PostgreSQL 16 (aprox. USD 15/mes)
- ElastiCache Redis 7.2 (aprox. USD 12/mes los primeros 12 meses Free Tier)

## Comandos de despliegue

```bash
# Despliegue completo
serverless deploy --stage dev

# Despliegue de función individual
serverless deploy function --function <nombre> --stage dev

# Desarrollo local
serverless offline

# Empaquetado sin desplegar
serverless package --stage dev
```

## Resultados (Fase 11.3)

Medición con k6 contra API Gateway (us-east-1), infra: Lambda nodejs20 (memoria 256–1024 MB)
+ RDS Proxy + PostgreSQL `db.t3.micro` + ElastiCache `cache.t3.micro`. Concurrencia de cuenta
elevada a **1000**. BD re-seedeada al estado limpio (`faker.seed(42)`) antes de la corrida.
Resúmenes en `k6/results/serverless-scenario-*.json` y `serverless-cold-start.json`.

| Escenario | VUs / iter | Reqs | Throughput (req/s) | avg | p90 | p95 | max | Error rate | Checks OK |
|---|---|---|---|---|---|---|---|---|---|
| 1 — carga baja | 10 | 3 761 | 21.9 | 130 ms | 140 ms | 155 ms | 3 831 ms | **0 %** | 100 % |
| 2 — carga media | 100 | 76 574 | 195.9 | 117 ms | 129 ms | 139 ms | 2 763 ms | **0 %** | 100 % |
| 3 — carga alta | 200 | 46 557 | 95.7 | 136 ms | 153 ms | 167 ms | 3 247 ms | **3.05 %**† | 96.95 % |
| 4 — bulk (presign+S3+bulk) | 100 iter | 301 | 21.5 | 337 ms | 470 ms | 1 222 ms | 2 334 ms | **0 %** | 100 % |

`max` alto en Esc. 1–3 = cold start de la primera invocación. En todos: **0 throttles y 0
errores de aplicación** (CloudWatch). Concurrencia pico observada: 41 (Esc.2), 25 (Esc.3).

† El 3.05 % del Esc. 3 son respuestas HTTP 400 **"Stock insuficiente"** (comportamiento de
negocio legítimo: algunos productos con stock bajo se agotan bajo carga sostenida de pedidos),
no fallos del sistema. Mismo comportamiento esperable en el monolito con idéntica lógica y seed.

### Cold start (métrica diferencial de serverless)

Init Duration real (del log REPORT) de las 14 Lambdas + presign, 5 muestras por función,
forzando contenedor nuevo antes de cada invocación (`scripts/cold-start-measure.sh`):

- **Promedio global: 911 ms** · rango por función **510–1172 ms**.
- Más ligera: `catalog-bulk-presign` (510 ms, solo S3, sin BD ni Sequelize).
- Más pesadas: `catalog-create` (1172 ms), `orders-create` (1135 ms), `catalog-list`
  (1076 ms) — cargan Sequelize/pg + validación y abren conexión a BD.
- Detalle por función en `k6/results/serverless-cold-start.json`.

