# Desglose de costos — ShopBench Serverless (Fase 12.2)

> **⏳ ESTADO: estimación + metodología. Las cifras autoritativas de AWS Cost
> Explorer requieren ~24 h de latencia de billing** (las corridas fueron el
> 2026-06-25; consultar Cost Explorer a partir del 2026-06-26). Ver §4 para el
> comando exacto a ejecutar.

## 1. Modelo de costo serverless (vs. EC2 del monolito/microservicios)

A diferencia del monolito y microservicios —que pagan una **instancia EC2 por
hora** corra o no carga— el serverless mezcla dos modelos:

| Componente | Modelo | Tarifa us-east-1 (on-demand) |
|------------|--------|------------------------------|
| **Lambda — requests**  | pago por uso | $0.20 por 1 M requests |
| **Lambda — cómputo**   | pago por uso | $0.00001667 por GB-segundo |
| **API Gateway (HTTP)** | pago por uso | $1.00 por 1 M requests (primeras 300 M) |
| RDS PostgreSQL `db.t3.micro` | **always-on** | ~$0.017/h |
| ElastiCache `cache.t3.micro` | **always-on** | ~$0.017/h |
| RDS Proxy (2 vCPU del t3.micro) | **always-on** | $0.015/vCPU-h ⇒ ~$0.030/h |
| VPC endpoint CloudWatch Logs | always-on (mientras exista) | $0.01/AZ-h × 3 ⇒ ~$0.030/h |
| Data transfer / S3 / CloudWatch | marginal | centavos en estas pruebas |

> **Free Tier:** esta cuenta tiene Free Tier efectivo (igual que el baseline del
> monolito). Lambda (1 M req + 400 k GB-s/mes) y API Gateway (1 M req/mes, 12 meses)
> probablemente absorben el cómputo de estas pruebas. Las cifras de §2/§3 son
> **on-demand sin Free Tier** (peor caso, para comparación justa de tarifas).

## 2. Estimación marginal por 1.000 requests (cómputo serverless puro)

- **API Gateway:** $1/M = **$0.00100 / 1k req** (componente dominante).
- **Lambda requests:** $0.20/M = $0.00020 / 1k req.
- **Lambda cómputo:** invocación media ~512 MB × ~50 ms facturados ⇒ ~0.025 GB-s
  × $0.00001667 ≈ **$0.00042 / 1k req** (escenarios con batch invocan varias
  Lambdas por request → cota superior).
- **Marginal serverless ≈ $0.0016 / 1k req**, dominado por API Gateway.

## 3. Componente always-on amortizado

RDS + Redis + Proxy ≈ **$0.064/h**. Amortizado sobre el throughput:

| Carga | Throughput | Req/hora | Always-on / 1k req | + marginal | **Total / 1k req (est.)** |
|-------|-----------|----------|--------------------|-----------|---------------------------|
| Pico (Esc. 2) | 195.9 RPS | 705.240 | $0.000091 | $0.0016 | **≈ $0.0017** |
| Baja (Esc. 1) | 21.9 RPS  | 78.840  | $0.000812 | $0.0016 | **≈ $0.0024** |

> **Comparación de tarifa (estimada, on-demand):** monolito $0.000121/1k req,
> microservicios $0.000996/1k req, **serverless ≈ $0.0017/1k req en pico**. A
> throughput sostenido alto, el serverless resulta **~14× más caro por request
> que el monolito**, porque API Gateway ($1/M) y el cómputo por invocación pesan
> más que repartir una instancia EC2 barata entre muchos requests.
>
> **Pero** el serverless **escala a cero**: sin tráfico, el cómputo cuesta $0 (solo
> queda el always-on de RDS/Redis, que podría sustituirse por Aurora Serverless v2
> o DynamoDB para acercarse al cero real). El monolito/microservicios pagan la EC2
> 24/7 haya o no carga. El cruce de conveniencia depende del **factor de uso**:
> serverless gana con tráfico intermitente/bajo; EC2 gana con tráfico alto sostenido.

## 4. Captura autoritativa (ejecutar ≥24 h después, 2026-06-26+)

```bash
# Costo por servicio en el día del experimento (UTC)
aws ce get-cost-and-usage --profile shopbench --region us-east-1 \
  --time-period Start=2026-06-25,End=2026-06-26 \
  --granularity DAILY --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query 'ResultsByTime[0].Groups[?Metrics.UnblendedCost.Amount!=`0`].[Keys[0],Metrics.UnblendedCost.Amount]' \
  --output table
```

Desglosar por: AWS Lambda, API Gateway, RDS, ElastiCache, CloudWatch, X-Ray, Data
Transfer. Rellenar la tabla real y recalcular el costo por 1.000 req con el costo
total observado / (requests totales del experimento / 1000).

- [ ] 12.2.1 Esperar 24 h (billing) — **pendiente**
- [ ] 12.2.2 Cost Explorer por servicio — **pendiente** (comando arriba)
- [ ] 12.2.3 Costo total y por 1.000 req (real) — **pendiente**
- [x] 12.2.4 Comparación tri-arquitectura (estimada) → `docs/results-comparison.md`
- [x] 12.2.5 Desglose documentado (este archivo)
