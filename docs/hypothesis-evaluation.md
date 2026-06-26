# Evaluación de hipótesis del marco experimental (Fase 13.4)

Evaluación de H1, H2 y H3 con la evidencia de las tres arquitecturas. Datos en
`docs/final-comparison-table.md` (verificados contra los `k6/results/` crudos).

> **Nota:** se usa la formulación de las hipótesis tal como aparece referida en el
> marco (`shopbench_plan_implementacion.md`): H1 = rendimiento bajo carga, H2 =
> costo operativo y escalabilidad, H3 = complejidad de implementación inicial /
> tiempo de despliegue, con el **monolito como línea base**. Conviene contrastar el
> enunciado direccional exacto con el documento de tesis antes de citar el veredicto.

---

## H1 — Rendimiento bajo carga

**Evidencia (4 escenarios, RPS y p95 incl. RTT):**

| | Throughput pico | p95 carga alta | Error pico |
|---|---|---|---|
| Monolito | 195.2 RPS | 328 ms | 3.29 % (stock) |
| Microservicios | 23.7 RPS | 24.576 ms (24.6 s) | 33.33 % (inter-svc) |
| Serverless | **195.9 RPS** | **167 ms** | 3.05 % (stock) |

**Veredicto:**
- **Serverless ≈ Monolito** en throughput (+0.4 %) y **mejor** en p95 bajo carga alta
  (−49.1 %), sin saturarse (concurrencia pico 25–41 de 1000).
- **Microservicios queda ~8× por debajo** (−87.9 % throughput) y se satura: el cuello
  de botella son las llamadas HTTP síncronas inter-servicios, no el cómputo (CPU host
  ~38.8 %).
- Si H1 postula que **el paradigma distribuido (micro/serverless) mejora el rendimiento
  bajo carga frente al monolito**, se **CONFIRMA para serverless** y se **REFUTA para
  microservicios**. La evidencia separa claramente los dos paradigmas distribuidos:
  serverless escala, microservicios (con orquestación síncrona) no.

---

## H2 — Costo operativo y escalabilidad

**Evidencia — escalabilidad:**
- Serverless absorbió 200 VUs con concurrencia automática (pico 41) y **0 throttles**
  tras elevar la cuota; escala a 1000 sin intervención.
- Monolito escala bien pero atado al tamaño de la instancia (vertical).
- Microservicios **no escala** en este diseño: throughput plano ~23 RPS.

**Evidencia — costo (estimado on-demand; real pendiente de Cost Explorer):**

| | Costo/1k req | Modelo |
|---|---|---|
| Monolito | $0.000121 | EC2 fija/hora, repartida entre requests |
| Microservicios | $0.000996 | misma EC2, pero 8× menos throughput ⇒ 8× más caro/req |
| Serverless | ~$0.0017 | pago por uso (API GW domina) + always-on RDS/Redis/Proxy |

**Veredicto:**
- **Escalabilidad: CONFIRMA la ventaja serverless** (elasticidad automática sin
  re-provisión).
- **Costo: resultado condicional.** A **tráfico alto y sostenido**, el serverless es
  ~14× más caro por request que el monolito (API Gateway $1/M + cómputo por invocación).
  A **tráfico intermitente/bajo**, el serverless gana porque **escala a cero** el
  cómputo mientras las arquitecturas EC2 pagan 24/7. El veredicto de H2 depende del
  **factor de utilización** asumido en el marco. *(Cifras reales pendientes — §
  `docs/cost-breakdown.md`.)*

---

## H3 — Complejidad de implementación / tiempo de despliegue

**Evidencia — tiempo de despliegue:**

| | Tiempo de despliegue | Qué incluye |
|---|---|---|
| Monolito | ~11.5 min | incl. setup interactivo en EC2 |
| Microservicios | **1.72 min** | `docker compose up -d --build` a 10 contenedores healthy |
| Serverless | 6.4 min | `serverless deploy` desde cero (386 s) |

**Veredicto:**
- Si H3 postula que **el monolito tiene el menor tiempo de despliegue**, la evidencia
  lo **REFUTA**: el monolito fue el **más lento** (11.5 min), microservicios el más
  rápido (1.72 min) y serverless intermedio (6.4 min).
- La métrica de tiempo de despliegue del monolito incluye setup interactivo, lo que
  infla su número; aun así no es el menor.
- **Complejidad de implementación inicial** (más allá del tiempo): es una dimensión
  cualitativa adicional (líneas de configuración, nº de artefactos). El serverless
  requirió definir 15 funciones + IAM + VPC + RDS Proxy + capa compartida; el monolito
  es un único servicio. Para un veredicto de complejidad conviene la **métrica de LOC
  de configuración** del marco (no medida aquí). El monolito probablemente gana en
  *simplicidad de razonamiento* (sin red interna ni cold start), pero **no** en tiempo
  de despliegue.

---

## Síntesis de hipótesis

| Hipótesis | Veredicto con la evidencia |
|-----------|----------------------------|
| **H1** Rendimiento bajo carga | Serverless ≈ monolito (y mejor p95); microservicios muy inferior. **El paradigma importa: serverless escala, micro síncrono no.** |
| **H2** Costo y escalabilidad | Escalabilidad: ventaja serverless clara. Costo: condicional al factor de uso (serverless caro a tráfico alto, barato a tráfico bajo/cero). |
| **H3** Complejidad / despliegue | Tiempo de despliegue: monolito **no** es el menor (refutado). Complejidad inicial: dimensión cualitativa pendiente de la métrica de LOC del marco. |

> **Acción recomendada:** contrastar estos veredictos con el **enunciado direccional
> exacto** de H1/H2/H3 del documento de tesis, y completar el costo real (Cost Explorer)
> antes de cerrar H2.
