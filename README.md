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

## Resultados preliminares (Fase 11.3)

Medición con k6 contra API Gateway (us-east-1), infra: Lambda nodejs20 + RDS Proxy +
PostgreSQL `db.t3.micro` + ElastiCache `cache.t3.micro`. Resúmenes en `k6/results/`.

| Escenario | VUs | Reqs | Throughput (req/s) | avg | p90 | p95 | max | Error rate | Checks OK |
|---|---|---|---|---|---|---|---|---|---|
| 1 — carga baja | 10 | 3 710 | 22.2 | 140 ms | 165 ms | 205 ms | 1 577 ms | **0.05 %** | 99.95 % |
| 2 — carga media | 100 | 75 866 | 193.2 | 122 ms* | 148 ms* | 164 ms* | 3 174 ms | **54.9 %** ⚠️ | 45.1 % |
| 3 — carga alta | 200 | 25 919 | 53.5 | 129 ms* | 151 ms* | 170 ms* | 2 264 ms | **92.8 %** ⚠️ | 7.2 % |

> ### ⚠️ Escenarios 2 y 3 NO son válidos todavía — límite de concurrencia de la cuenta
>
> La cuenta AWS tiene el **límite por defecto de concurrencia de Lambda = 10**
> (`ConcurrentExecutions: 10`). Bajo 100/200 VUs casi todas las invocaciones se
> **throttlean (HTTP 429)**: se registraron **~44 361 throttles y 0 errores de
> aplicación** — el código funciona, lo que satura es el cupo de la cuenta. La
> `ConcurrentExecutions` máxima observada topó exactamente en **10**.
>
> Por eso, en los Esc. 2 y 3:
> - El **error rate alto es artificial** (throttling, no fallo del sistema).
> - Las latencias marcadas con `*` están **sesgadas a la baja**: las respuestas 429
>   retornan casi instantáneas y arrastran los percentiles hacia abajo.
>
> **Acción requerida antes de medir carga media/alta:** solicitar aumento de cuota en
> **Service Quotas → AWS Lambda → "Concurrent executions"** (subir de 10 a ~1000) y
> **re-ejecutar** los Escenarios 2 y 3. El Escenario 1 (10 VUs) sí es válido porque
> cabe dentro del cupo actual.
>
> _Pendientes de Fase 11: cold start (`scripts/cold-start-measure.sh 5`) y Escenario 4
> bulk (`k6 run k6/scenarios/scenario-4-bulk.js`), no ejecutados en esta corrida._

