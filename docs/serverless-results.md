# Resultados finales — ShopBench Serverless (Fase 12)

Documento de cierre de la **Fase 12** para la arquitectura serverless. Consolida
las 8 métricas del marco experimental + el cold start (métrica diferencial de
serverless) y deja preparada la comparación tri-arquitectura
(`docs/results-comparison.md`).

> **Procedencia de los datos (leer antes de citar):**
> - **Serverless — AWS Lambda (nodejs20, 256–1024 MB) + API Gateway HTTP + RDS Proxy
>   + RDS PostgreSQL `db.t3.micro` + ElastiCache `cache.t3.micro`, us-east-1,
>   2026-06-25.** Corridas k6 reales (`k6/results/serverless-scenario-*.json`),
>   métricas lado-servidor de CloudWatch/Lambda Insights
>   (`k6/results/serverless-server-metrics.json`) y cold start del log REPORT
>   (`k6/results/serverless-cold-start.json`).
> - Concurrencia de cuenta elevada a **1000** (caso AWS Support) antes de medir.
> - BD re-seedeada al estado reproducible (`faker.seed(42)`: 1.000 users / 5.000
>   products / 10.000 orders) antes de la corrida.
> - La latencia incluye el **RTT de red** cliente→us-east-1 (igual que el baseline
>   del monolito), por eso es comparable con él.

---

## 1. Resultados por escenario (k6, lado cliente)

| Escenario | VUs / iter | Reqs | Throughput (RPS) | avg (ms) | p90 (ms) | p95 (ms) | max (ms) | Error (%) | Checks OK (%) |
|-----------|-----------|------|------------------|----------|----------|----------|----------|-----------|---------------|
| 1 — Baja (lectura)         | 10  | 3.761  | 21.9 | 130 | 140 | 155  | 3.831 | 0.00     | 100.0 |
| 2 — Media (lectura mixta)  | 100 | 76.574 | 195.9 | 117 | 129 | 139  | 2.763 | 0.00     | 100.0 |
| 3 — Alta (orders+invoices) | 200 | 46.557 | 95.7 | 136 | 153 | 167  | 3.247 | 3.05†    | 96.95 |
| 4 — Masiva (bulk presign+S3+bulk) | 10 | 301 | 21.5 | 337 | 470 | 1.222 | 2.334 | 0.00 | 100.0 |

- `max` alto en Esc. 1–3 = **cold start** de la primera invocación de cada Lambda.
- **0 throttles y 0 errores de aplicación** (CloudWatch) en las cuatro corridas.
- Concurrencia pico observada: **41** (Esc. 2), **25** (Esc. 3) — muy por debajo de 1000.
- p99 no se capturó (k6 `summaryTrendStats` por defecto = avg/min/med/max/p90/p95).

† El 3.05 % del Esc. 3 son respuestas HTTP 400 **"Stock insuficiente"** (negocio
legítimo: productos con stock bajo se agotan bajo carga sostenida de pedidos), no
fallos del sistema. El monolito mostró 3.29 % por la misma causa.

---

## 2. Métricas lado-servidor por función (CloudWatch + Lambda Insights)

Ventana 2026-06-25 14:00–15:10 UTC (cubre las 4 corridas + cold start). La memoria
máx usada y el CPU son de Lambda Insights; la duración es la de ejecución de la
Lambda (sin red ni API Gateway).

| Función | Mem provista (MB) | Mem máx usada (MB) | Utilización (%) | Duration avg (ms) | CPU avg (ms) |
|---------|------------------:|-------------------:|----------------:|------------------:|-------------:|
| auth-register        | 512  | 124 | 24.2 | 336.4 | 180.0 |
| auth-login           | 512  | 114 | 22.3 | 9.3   | 86.0  |
| auth-me              | 256  | 119 | 46.5 | 25.7  | 7.2   |
| catalog-list         | 256  | 135 | 52.7 | 15.8  | 5.1   |
| catalog-get          | 256  | 134 | 52.3 | 14.5  | 4.8   |
| catalog-search       | 512  | 114 | 22.3 | 52.5  | 96.0  |
| catalog-create       | 512  | 131 | 25.6 | 23.2  | 130.0 |
| catalog-bulk-presign | 256  | 109 | 42.6 | 58.6  | 20.0  |
| catalog-bulk         | 1024 | 157 | 15.3 | 171.4 | 86.0  |
| orders-create        | 1024 | 199 | 19.4 | 25.5  | 13.8  |
| orders-get           | 256  | 117 | 45.7 | 196.4 | 64.0  |
| orders-list          | 512  | 130 | 25.4 | 9.3   | 7.7   |
| orders-invoice       | 1024 | 161 | 15.7 | 12.9  | 13.8  |
| reports-sales        | 1024 | 122 | 11.9 | 21.5  | 240.0 |
| reports-top          | 1024 | 149 | 14.6 | 502.7 | 374.0 |

**Hallazgos de eficiencia:**
- **Memoria sobre-aprovisionada:** ninguna función supera ~199 MB de uso real, pero
  varias están provistas con 1024 MB (utilización 12–19 %). `reports-sales` usa solo
  **11.9 %** (122/1024 MB). Hay margen claro de bajar memoria para reducir costo
  (con el trade-off de que Lambda escala CPU con la memoria).
- **Duration servidor ≪ latencia cliente:** p. ej. `catalog-list` ejecuta en **15.8 ms**
  pero el p95 cliente del Esc. 2 es **139 ms**. La diferencia (~120 ms) es **red +
  API Gateway**, no cómputo. En funciones ligeras el overhead de la plataforma domina.

---

## 3. Cold start (métrica diferencial de serverless)

`Init Duration` real del log REPORT, 5 muestras por función forzando contenedor nuevo
(`scripts/cold-start-measure.sh`). Detalle en `serverless-cold-start.json`.

| Métrica | Valor |
|---------|-------|
| Promedio global (15 funciones) | **911 ms** |
| Rango por función | 510 – 1.172 ms |
| Más ligera | `catalog-bulk-presign` 510 ms (solo S3, sin Sequelize/BD) |
| Más pesadas | `catalog-create` 1.172 ms · `orders-create` 1.135 ms · `catalog-list` 1.076 ms |

El cold start lo determina sobre todo cargar el layer común (Sequelize/pg + deps) e
inicializar la conexión: las funciones que tocan BD pagan ~1 s; la de presign (solo
SDK de S3) ~0.5 s.

---

## 4. Tabla maestra (8 métricas del marco experimental)

| # | Métrica | Serverless (AWS Lambda + API GW + RDS/Redis) |
|---|---------|----------------------------------------------|
| 1 | Throughput pico (RPS)      | **195.9** (Esc. 2) |
| 2 | Latencia p95 (ms)          | 139–167 (Esc. 2/3, incl. RTT red) |
| 3 | CPU                        | No hay host; CPU por invocación 5–374 ms (Insights). La plataforma abstrae el cómputo |
| 4 | RAM (máx usada / provista) | 109–199 MB usados; utilización **12–53 %** (sobre-aprovisionada) |
| 5 | Tasa de error (%)          | 0 (Esc. 1/2/4) · 3.05 stock (Esc. 3) |
| 6 | Tiempo de despliegue (min) | **6.4** (386 s, `serverless deploy` desde cero) |
| 7 | Costo por hora / 1k req    | Ver `docs/cost-breakdown.md` (modelo pago-por-uso + always-on RDS/Redis/Proxy) |
| 8 | **Cold start**             | **avg 911 ms** (510–1.172 ms) — N/A en monolito/microservicios |

---

## 5. Síntesis

La arquitectura serverless **iguala el throughput pico del monolito** (195.9 vs
195.2 RPS) y su tasa de error por stock (3.05 vs 3.29 %), con p95 comparable
(139–167 vs 142–328 ms) y **sin saturarse** bajo 200 VUs (concurrencia pico 25–41
de 1000). Escala automáticamente sin tocar infraestructura. El precio de esa
elasticidad es el **cold start (~0.9 s)**, ausente en arquitecturas de contenedor
persistente, y un modelo de costo distinto (pago-por-uso del cómputo, pero RDS +
Redis + Proxy siguen siendo always-on). Ver comparación completa en
`docs/results-comparison.md`.
