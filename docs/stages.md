# Stages: dev vs prod

El proyecto usa dos stages de Serverless Framework, desplegados como stacks
CloudFormation independientes (`shopbench-serverless-<stage>`).

| Aspecto | `dev` | `prod` |
|---|---|---|
| Propósito | Desarrollo e iteración | Mediciones experimentales finales (tesis) |
| Despliegue | `serverless deploy --stage dev` | `serverless deploy --stage prod` |
| Variables | `.env.deploy.dev` | `.env.deploy.prod` |
| Alarmas / métricas detalladas | No | Sí (Fase 10: X-Ray, Lambda Insights, alarmas) |
| Bucket CSV | `shopbench-csv-uploads-dev` | `shopbench-csv-uploads-prod` |
| API base | endpoint propio | endpoint propio |

## Carga de variables

Las variables se cargan al entorno antes de desplegar (no se commitean):

```bash
set -a; source .env.deploy.dev; set +a
export AWS_REGION=us-east-1 AWS_PROFILE=shopbench
serverless deploy --stage dev
```

`serverless.ts` resuelve `${env:VAR, "default"}`; los defaults apuntan al entorno
local Docker, de modo que sin cargar `.env.deploy.*` se puede usar `serverless offline`.

## Infraestructura compartida vs por stage

- **Compartida (creada en Fase 1, una sola vez):** RDS, RDS Proxy, ElastiCache,
  Security Groups, secret. Ambos stages apuntan a los mismos endpoints.
- **Por stage (creada por CloudFormation en cada deploy):** Lambdas, API Gateway,
  layer, bucket S3 de CSV, roles de ejecución.

> Para las mediciones finales se usa `prod` para aislar el ruido del desarrollo.
