# Tabla maestra comparativa final — 3 arquitecturas (Fase 13.3)

Comparación numérica final de **Monolito vs. Microservicios vs. Serverless** sobre
el mismo código de negocio, el mismo dataset (`faker.seed(42)`) y los mismos 4
escenarios k6. Todos los valores verificados contra los `k6/results/` crudos de
cada proyecto.

> **Baseline de los % de diferencia: el Monolito** (AWS EC2 c7i-flex.large), por ser
> la línea base de la tesis. Monolito y microservicios comparten tipo de instancia
> (apples-to-apples); el serverless no tiene host comparable. Las tres latencias
> incluyen el mismo RTT de red cliente→us-east-1.

## 1. Throughput por escenario (RPS)

| Escenario | Monolito | Microservicios | Serverless | Serverless vs Mono | Micro vs Mono |
|-----------|---------:|---------------:|-----------:|-------------------:|--------------:|
| 1 — Baja  | 23.4  | 21.6 | 21.9  | −6.4 %  | −7.7 %  |
| 2 — Media | 195.2 | 23.2 | 195.9 | **+0.4 %** | −88.1 % |
| 3 — Alta  | 94.0  | 23.7 | 95.7  | **+1.8 %** | −74.8 % |
| 4 — Bulk  | 21.2  | 15.4 | 21.5  | +1.4 %  | −27.4 % |

## 2. Latencia p95 por escenario (ms)

| Escenario | Monolito | Microservicios | Serverless | Serverless vs Mono |
|-----------|---------:|---------------:|-----------:|-------------------:|
| 1 — Baja  | 142 | 1.247  | 155   | +9.2 %  |
| 2 — Media | 168 | 11.817 | 139   | **−17.3 %** |
| 3 — Alta  | 328 | 24.576 | 167   | **−49.1 %** |
| 4 — Bulk  | 770 | 1.351  | 1.222 | +58.7 % |

> Microservicios crece a 11.817–24.576 ms (11.8–24.6 s) por saturación
> inter-servicios. Serverless tiene el p95 **más bajo** bajo carga media/alta.

## 3. Tasa de error por escenario (%)

| Escenario | Monolito | Microservicios | Serverless |
|-----------|---------:|---------------:|-----------:|
| 1 — Baja  | 0    | 0     | 0    |
| 2 — Media | 0    | 26.66 | 0    |
| 3 — Alta  | 3.29†| 33.33 | 3.05†|
| 4 — Bulk  | 0    | 0     | 0    |

† Monolito y serverless: error por stock agotado (negocio legítimo). Microservicios:
fallo de `POST /orders` por contención inter-servicios (`reserveStock`).

## 4. Tabla maestra — 8 métricas del marco experimental

| # | Métrica | Monolito | Microservicios | Serverless | Ganador |
|---|---------|----------|----------------|------------|---------|
| 1 | Throughput pico (RPS)       | 195.2 | 23.7 | **195.9** | Mono ≈ Serverless |
| 2 | Latencia p95 carga alta (ms)| 328 | 24.576 (24.6 s) | **167** | **Serverless** |
| 3 | CPU                         | ~65–73 % host | ~38.8 % host | sin host (5–374 ms/invoc) | n/c |
| 4 | RAM                         | ~19 % (760 MB) | ~19.9 % (800 MB) | 12–53 % util/función | n/c |
| 5 | Error pico (%)              | 3.29 (stock) | 33.33 (inter-svc) | **3.05 (stock)** | Mono ≈ Serverless |
| 6 | Despliegue (min)            | 11.5 | **1.72** | 6.4 | Microservicios |
| 7 | Costo/1k req (est. on-dem.) | **$0.000121** | $0.000996 | ~$0.0017 | Monolito |
| 8 | Cold start                  | N/A | N/A | 911 ms (510–1.172) | Mono/Micro |

## 5. Diferencias porcentuales clave (throughput pico, baseline monolito)

- **Serverless vs Monolito:** 195.9 vs 195.2 RPS ⇒ **+0.4 %** (empate técnico).
- **Microservicios vs Monolito:** 23.7 vs 195.2 RPS ⇒ **−87.9 %** (~8× menos).
- **Serverless vs Microservicios:** 195.9 vs 23.7 RPS ⇒ **+726 %** (~8.3× más).

## 6. Ganador por métrica (síntesis)

| Métrica | Ganador | Margen |
|---------|---------|--------|
| Throughput | Monolito ≈ Serverless | empate (~195 RPS) |
| Latencia p95 bajo carga | **Serverless** | −49 % vs monolito en Esc. 3 |
| Resiliencia a errores | Monolito ≈ Serverless | ~3 % (stock) vs 33 % (micro) |
| Escalado automático | **Serverless** | a 1000 sin saturar |
| Despliegue | Microservicios | 1.72 min |
| Costo/req (tráfico alto sostenido) | **Monolito** | ~14× más barato que serverless |
| Costo (tráfico intermitente) | **Serverless** | escala a cero el cómputo |
| Sin cold start | Monolito / Micro | serverless paga ~0.9 s |
| Menor overhead de comunicación | Monolito ≈ Serverless | micro: cuello inter-servicios |

> Costo: estimación on-demand; cifras reales pendientes de Cost Explorer
> (`docs/cost-breakdown.md`). El resto está verificado contra datos crudos.
