# Diferencias arquitectónicas legítimas (Fase 13.2)

Diferencias técnicas **no funcionales** entre las tres arquitecturas: impactan las
métricas medidas pero **no la equivalencia funcional** (mismo resultado de negocio).
Cada una es **inherente al paradigma**, no una decisión arbitraria — requisito de
validez para la comparación de la tesis.

> Las tres arquitecturas comparten el **mismo código de dominio** (validaciones,
> cálculo de totales, descuento de stock, generación de factura) y el **mismo dataset**
> (`faker.seed(42)`). Lo que cambia es la **plataforma de ejecución y comunicación**.

---

## 1. Carga masiva (Escenario 4): S3 + presign vs multipart directo

| Arquitectura | Mecanismo |
|---|---|
| Monolito / Microservicios | `POST /products/bulk` multipart directo (el archivo viaja en el request) |
| **Serverless** | 3 pasos: `GET /bulk-presign` → `PUT` a S3 (URL prefirmada) → `POST /bulk {s3Key}` |

**Justificación técnica:** API Gateway + Lambda tienen un **límite de payload de 6 MB**
(síncrono) y no son el patrón recomendado para subir archivos grandes. El patrón nativo
serverless es **subir a S3 con URL prefirmada** y procesar el objeto desde la Lambda.
**No altera la equivalencia**: ambos insertan los mismos 500 productos por lote desde el
mismo CSV. Sí altera la **latencia medida** del Esc. 4 (3 saltos de red vs 1), por eso el
p95 del bulk serverless (1.222 ms) no es comparable 1:1 con el multipart del monolito
(770 ms) — es el costo inherente del patrón, no una ineficiencia del código.

---

## 2. Comunicación entre componentes: función en proceso vs REST síncrono vs invocación gestionada

| Arquitectura | Comunicación interna |
|---|---|
| Monolito | Llamada de **función en proceso** (0 red) |
| Microservicios | **REST síncrono** entre contenedores (axios, p. ej. `orders → catalog.reserveStock`) |
| Serverless | Cada endpoint es una **Lambda independiente** tras API Gateway; sin orquestación síncrona entre funciones en estos flujos |

**Justificación técnica:** es la **esencia de cada paradigma**. El overhead inter-servicios
del microservicio (cola de requests esperando los saltos HTTP) es precisamente el fenómeno
que la tesis caracteriza (throughput ~8× menor con CPU al ~38 %). El serverless evita esa
cadena síncrona en los flujos medidos. **No altera la equivalencia** (mismo resultado de
negocio), pero **explica la diferencia de throughput/latencia**.

---

## 3. Observabilidad: Prometheus + Grafana vs CloudWatch + Lambda Insights

| Arquitectura | Stack de observabilidad |
|---|---|
| Monolito / Microservicios | Prometheus + Grafana (namespaces `ShopBench/*`) |
| **Serverless** | CloudWatch + Lambda Insights + X-Ray (nativo de AWS) |

**Justificación técnica:** medir Lambda con Prometheus exigiría un sidecar/scraper que
**no existe en el modelo serverless** (no hay proceso persistente que exponga `/metrics`) e
introduciría overhead artificial. CloudWatch es la herramienta **nativa**. **No altera la
equivalencia funcional** ni los valores medidos (latencia/throughput vienen de k6, igual
para las tres); solo cambia **de dónde** se leen las métricas de recursos (CPU/RAM): host
en EC2, por invocación en Lambda.

---

## 4. Métrica de recursos: CPU/RAM de host vs por invocación

| Arquitectura | Métrica de recurso |
|---|---|
| Monolito / Microservicios | CPU/RAM **del host** (% de la instancia EC2) |
| **Serverless** | CPU-time y memoria **por invocación** (Lambda Insights); no hay host |

**Justificación técnica:** el serverless **abstrae el servidor** — no existe un "host" cuyo
% de CPU medir. La métrica equivalente es el consumo por invocación. Por eso la fila CPU/RAM
de la tabla maestra **no es directamente comparable** entre paradigmas; se reporta en la
unidad propia de cada uno y se interpreta cualitativamente.

---

## 5. Cold start: exclusivo de serverless

**Justificación técnica:** monolito y microservicios mantienen **procesos/contenedores
persistentes** (sin arranque en frío entre requests). El serverless inicializa un entorno de
ejecución bajo demanda → `Init Duration` (~911 ms). Es una **métrica diferencial inherente al
paradigma**, no comparable (N/A en los otros dos), y se reporta por separado.

---

## Conclusión

Ninguna de estas diferencias rompe la **equivalencia funcional** (mismo input → mismo
resultado de negocio): todas son consecuencias **inherentes al paradigma** de cada
arquitectura. Son, de hecho, parte de lo que la tesis busca medir: cómo el paradigma de
ejecución y comunicación impacta rendimiento, costo y operación **a igualdad de lógica de
negocio**. La validación de la equivalencia funcional propiamente dicha (mismos JWT, mismos
productos, mismo total/stock, misma factura, mismos reportes) se aborda en la suite de
equivalencia (Fase 13.1).
