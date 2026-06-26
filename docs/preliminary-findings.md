# Hallazgos preliminares — Serverless en el caso ShopBench (Fase 12.3.3)

Hallazgos cualitativos de la comparación tri-arquitectura. Datos en
`docs/serverless-results.md` y `docs/results-comparison.md`.

## 1. Dónde gana serverless

- **Escalado sin saturación.** Con 200 VUs concurrentes el serverless mantuvo p95
  167 ms y 0 throttles (concurrencia pico 25–41 de 1000). Los microservicios se
  saturan a ~23 RPS por las llamadas inter-servicios; el monolito escala bien pero
  está atado al tamaño de la instancia. Lambda añade capacidad automáticamente.
- **Throughput del monolito sin gestionar servidores.** 195.9 RPS en pico, igualando
  al monolito (195.2), pero sin aprovisionar, parchear ni autoescalar hosts.
- **Latencia estable bajo carga.** El p95 del serverless (139–167 ms) varió poco
  entre carga media y alta; el monolito subió de 168 a 328 ms al pasar de 100 a 200
  VUs.
- **Costo cero en reposo (cómputo).** Sin tráfico, el cómputo no cuesta nada. Ideal
  para cargas intermitentes; las arquitecturas EC2 pagan 24/7.
- **Aislamiento por función.** Cada endpoint es una Lambda independiente: un endpoint
  pesado no consume el CPU de los demás (a diferencia del monolito in-process).

## 2. Dónde pierde serverless

- **Cold start (~0.9 s).** Métrica diferencial y su mayor desventaja: la primera
  invocación de cada Lambda paga 510–1.172 ms de `Init Duration` (cargar Sequelize/pg
  + abrir conexión). Inexistente en monolito/microservicios (contenedores
  persistentes). Penaliza cargas con picos esporádicos tras periodos de inactividad.
- **Costo por request más alto a tráfico sostenido.** ~$0.0017/1k req estimado vs
  $0.000121 del monolito (~14×): API Gateway ($1/M) y el cómputo por invocación
  pesan más que repartir una EC2 barata entre muchos requests.
- **El RTT/API Gateway domina la latencia de funciones ligeras.** `catalog-list`
  ejecuta en 15.8 ms pero el cliente ve ~139 ms: ~120 ms son red + API Gateway. El
  cómputo casi no importa; la plataforma sí.
- **Always-on oculto.** Aunque el cómputo escala a cero, RDS + Redis + RDS Proxy
  siguen costando por hora. El "serverless puro" requeriría Aurora Serverless v2 /
  DynamoDB.

## 3. Métricas más diferentes entre arquitecturas

1. **Throughput:** monolito y serverless ~195 RPS; microservicios ~24 RPS (8× menos).
   La diferencia clave del estudio: el overhead de comunicación inter-servicios.
2. **Cold start:** exclusivo de serverless (~911 ms). Métrica que no existe en las
   otras dos.
3. **Modelo de costo:** EC2 = costo fijo por hora; serverless = pago por uso + base
   always-on. Cambia cuál conviene según el factor de utilización.
4. **CPU/RAM:** medibles a nivel host en EC2 (~65 % / ~38.8 % CPU); en serverless no
   hay host — solo CPU/memoria por invocación, con memoria **sobre-aprovisionada**
   (utilización 12–53 %, margen de optimización de costo).

## 4. Conclusión preliminar

Para ShopBench, **serverless y monolito empatan en rendimiento** (throughput y error),
y **ambos superan claramente a microservicios**, cuyo cuello de botella inter-servicios
lo limita a ~1/8 del throughput. La elección serverless vs monolito no es de
rendimiento sino de **modelo operativo y de costo**: serverless conviene con tráfico
**variable o impredecible** (escala a cero, sin gestión de servidores, acepta el cold
start), mientras que el monolito conviene con tráfico **alto y sostenido** (menor costo
por request, sin cold start). Los microservicios solo se justifican por razones
organizativas/de dominio, no de rendimiento ni costo en este caso de estudio.

> **Pendiente para confirmar:** cifras reales de costo (Cost Explorer, ≥24 h) y, si se
> requiere rigor adicional, medir cold start con concurrencia provisionada (Provisioned
> Concurrency) como mitigación documentada.
