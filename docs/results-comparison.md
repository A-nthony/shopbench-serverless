# Comparación tri-arquitectura — Monolito vs. Microservicios vs. Serverless

Comparación final de las tres arquitecturas del caso de estudio ShopBench, sobre
**el mismo código de negocio y el mismo dataset** (`faker.seed(42)`: 1.000 users /
5.000 products / 10.000 orders) y los **mismos 4 escenarios k6**.

> **Procedencia y comparabilidad:**
> - **Monolito** — AWS EC2 `c7i-flex.large` (2 vCPU/4 GB), us-east-1, 2026-06-23.
> - **Microservicios** — AWS EC2 `c7i-flex.large` (mismo tipo), us-east-1, 2026-06-24.
>   Fuente: `shopbench-microservices/docs/results-monolith-vs-microservices.md`.
> - **Serverless** — AWS Lambda + API Gateway + RDS Proxy + RDS `db.t3.micro` +
>   ElastiCache `cache.t3.micro`, us-east-1, 2026-06-25. Fuente:
>   `docs/serverless-results.md`.
> - Las tres incluyen **RTT de red real** cliente→us-east-1. Monolito y micro
>   comparten tipo de instancia (apples-to-apples). El serverless no tiene host
>   comparable (la plataforma abstrae el cómputo), así que CPU/RAM se reportan en
>   su propia unidad.

---

## 1. Throughput y latencia por escenario

| Escenario | Monolito RPS / p95 | Microservicios RPS / p95 | Serverless RPS / p95 |
|-----------|--------------------|--------------------------|----------------------|
| 1 — Baja        | 23.4 / 142 ms | 21.6 / 1.247 ms | **21.9 / 155 ms** |
| 2 — Media       | 195.2 / 168 ms | 23.2 / 11.817 ms | **195.9 / 139 ms** |
| 3 — Alta        | 94.0 / 328 ms | 23.7 / 24.576 ms | **95.7 / 167 ms** |
| 4 — Masiva/bulk | 100 lotes / 770 ms | 15.4 / 1.351 ms | **100 iter / 1.222 ms** |

> p95 verificado contra los JSON crudos de cada proyecto (`k6/results/`): micro AWS
> = 1.247 / 11.817 / 24.576 / 1.351 ms (el punto es separador de miles; equivale a
> 1.2 s / 11.8 s / 24.6 s / 1.4 s). Los microservicios **se saturan** (~23 RPS plano,
> p95 que crece con los VUs) por el cuello de botella de las llamadas HTTP síncronas
> inter-servicios; el monolito y el serverless no.

**Lectura:** monolito y serverless rinden casi idéntico (195 RPS en pico, p95 de
~140–330 ms); los microservicios quedan **~8× por debajo** en throughput por la
coordinación inter-servicios. El serverless logra el throughput del monolito **sin
gestionar servidores** y sin saturarse (concurrencia pico 25–41 de 1000).

---

## 2. Tabla maestra — 8 métricas del marco experimental

| # | Métrica | Monolito (EC2) | Microservicios (EC2) | **Serverless (Lambda)** |
|---|---------|----------------|----------------------|-------------------------|
| 1 | Throughput pico (RPS)        | 195.2 | 23.7 | **195.9** |
| 2 | Latencia p95 (ms)            | 142–328 | 1.247–24.576 ms (1.2–24.6 s) | **139–167** |
| 3 | CPU pico                     | ~65 % host | ~38.8 % host | sin host; 5–374 ms CPU/invoc |
| 4 | RAM                          | ~19 % (~760 MB/4 GB) | ~19.9 % (~800 MB/4 GB) | 12–53 % util/función (109–199 MB) |
| 5 | Tasa de error (%)            | 0 · 3.29 stock | 0 / 26.66 / 33.33 | 0 · 3.05 stock |
| 6 | Tiempo de despliegue (min)   | ~11.5 | **1.72** | 6.4 |
| 7 | Costo/1.000 req (est. on-demand) | **$0.000121** | $0.000996 | ~$0.0017 |
| 8 | **Cold start**               | N/A | N/A | **avg 911 ms** (510–1.172) |

> Costo: estimación on-demand. Cifras autoritativas de Cost Explorer pendientes de
> la latencia de billing (ver `docs/cost-breakdown.md`).

---

## 3. Quién gana en qué

| Dimensión | Ganador | Comentario |
|-----------|---------|------------|
| Throughput pico | Monolito ≈ Serverless | empate técnico (~195 RPS); micro 8× por debajo |
| Latencia bajo carga | Serverless | p95 más estable (139–167 ms) y sin saturación |
| Escalado | **Serverless** | automático a 1000 concurrencia; los otros saturan/requieren re-provisión |
| Operación / no-servidores | **Serverless** | cero gestión de host, parches, autoscaling |
| Costo por request (alto tráfico sostenido) | **Monolito** | EC2 barata repartida; serverless paga API GW + cómputo/invoc |
| Costo con tráfico intermitente/bajo | **Serverless** | escala a cero el cómputo; EC2 paga 24/7 |
| Latencia de primer request | Monolito / Micro | el serverless paga **cold start ~0.9 s** |
| Velocidad de despliegue | Microservicios | 1.72 min (docker compose) vs 6.4 (sls) vs 11.5 (monolito) |
| Simplicidad de razonamiento | Monolito | sin red interna ni cold start; micro sufre overhead inter-servicios |

Detalle cualitativo en `docs/preliminary-findings.md`.
