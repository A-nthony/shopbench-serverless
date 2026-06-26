# Resumen ejecutivo — Comparación tri-arquitectura ShopBench

**Caso de estudio:** ShopBench (tienda de electrónica) implementada con el **mismo
código de dominio** en tres paradigmas —**Monolito**, **Microservicios** y
**Serverless**— y medida bajo los **mismos 4 escenarios de carga** (k6) y el **mismo
dataset reproducible** (`faker.seed(42)`: 1.000 usuarios / 5.000 productos / 10.000
pedidos). Todas las cifras están verificadas contra los resultados crudos de k6 de
cada proyecto.

**Infraestructura medida (us-east-1, 2026-06):**
- Monolito y Microservicios: AWS EC2 `c7i-flex.large` (2 vCPU / 4 GB, mismo tipo).
- Serverless: AWS Lambda (nodejs20) + API Gateway HTTP + RDS Proxy + RDS PostgreSQL
  `db.t3.micro` + ElastiCache `cache.t3.micro`.

---

## Hallazgos principales

### 1. Rendimiento: serverless empata al monolito; ambos superan ~8× a microservicios
- **Throughput pico:** Monolito 195.2 RPS · Serverless **195.9 RPS** · Microservicios
  23.7 RPS. Serverless iguala al monolito (+0.4 %) **sin gestionar servidores**.
- **Latencia p95 bajo carga alta:** Serverless **167 ms** vs Monolito 328 ms (−49 %)
  vs Microservicios 24.576 ms (24.6 s, saturado).
- **Cuello de botella de microservicios:** las llamadas HTTP síncronas inter-servicios
  serializan el trabajo (throughput plano ~23 RPS con CPU host ~38 %). No es un
  problema de cómputo, es de coordinación.

### 2. Escalabilidad: ventaja clara del serverless
- Absorbió 200 VUs concurrentes con escalado automático (concurrencia pico 41) y
  **0 throttles** tras elevar la cuota de cuenta (10 → 1.000). Sin re-provisionar nada.
- El monolito escala vertical (atado a la instancia); el microservicio no escala en
  este diseño síncrono.

### 3. Costo: depende del factor de uso
- A **tráfico alto sostenido**, el serverless es **más caro por request** (~$0.0017/1k
  est. vs $0.000121 del monolito): API Gateway ($1/M) y el cómputo por invocación pesan
  más que repartir una EC2 barata.
- A **tráfico intermitente/bajo**, el serverless gana: **escala a cero** el cómputo,
  mientras las arquitecturas EC2 pagan 24/7.
- *(Cifras reales pendientes de AWS Cost Explorer — latencia de billing ~24h.)*

### 4. Cold start: el precio de la elasticidad serverless
- Métrica **exclusiva** del serverless: `Init Duration` promedio **911 ms** (rango
  510–1.172 ms). Las funciones que cargan Sequelize/pg y abren conexión a BD pagan ~1 s;
  la de presign (solo S3) ~0.5 s. Inexistente en monolito/microservicios (procesos
  persistentes).

### 5. Eficiencia de recursos
- Memoria Lambda **sobre-aprovisionada**: utilización 12–53 % (varias funciones a 1024 MB
  usan <200 MB) → margen de optimización de costo.
- La **duración de ejecución servidor es mucho menor que la latencia cliente** (p. ej.
  `catalog-list` 15.8 ms vs 139 ms): en funciones ligeras domina la red + API Gateway,
  no el cómputo.

### 6. Despliegue
- Microservicios 1.72 min (`docker compose`) · Serverless 6.4 min (`serverless deploy`)
  · Monolito 11.5 min (incl. setup interactivo). El monolito **no** es el más rápido.

---

## Veredicto sobre las hipótesis (resumen)

| Hipótesis | Resultado |
|-----------|-----------|
| **H1** Rendimiento bajo carga | Serverless ≈ monolito (y mejor p95); microservicios muy inferior. El paradigma decide: serverless escala, micro síncrono no. |
| **H2** Costo y escalabilidad | Escalabilidad: ventaja serverless. Costo: condicional al factor de uso. |
| **H3** Complejidad / despliegue | Tiempo de despliegue: monolito no es el menor (refutado). Complejidad inicial: cualitativa, pendiente de métrica LOC. |

---

## Conclusión

Para ShopBench, **serverless y monolito empatan en rendimiento** y **ambos superan
ampliamente a microservicios**. La elección entre serverless y monolito **no es de
rendimiento sino de modelo operativo y de costo**:

- **Serverless** conviene con tráfico **variable o impredecible**: escala
  automáticamente, no exige gestión de servidores y escala a cero el cómputo en reposo
  — a cambio de un **cold start (~0.9 s)** y mayor costo por request a tráfico alto.
- **Monolito** conviene con tráfico **alto y sostenido**: menor costo por request, sin
  cold start, razonamiento más simple.
- **Microservicios** se justifican por razones **organizativas / de dominio**, no de
  rendimiento ni costo en este caso de estudio.

> **Pendientes para el cierre formal:** (1) costo real de Cost Explorer (≥24 h);
> (2) ejecutar la suite de equivalencia funcional con `ARCH=serverless` (Fase 13.1,
> requiere infra encendida); (3) contrastar el enunciado direccional exacto de H1–H3 con
> el documento de tesis. Detalle completo en `docs/serverless-results.md`,
> `docs/results-comparison.md`, `docs/final-comparison-table.md`,
> `docs/hypothesis-evaluation.md`, `docs/cost-breakdown.md`,
> `docs/architectural-differences-final.md`, `docs/preliminary-findings.md`.
