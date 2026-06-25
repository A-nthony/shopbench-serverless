# AWS Resources — shopbench-serverless

**Cuenta:** 051918171523 · **Región:** us-east-1 · **Perfil CLI:** shopbench
**Fase 1 iniciada:** 2026-06-23

## Red

| Recurso | ID |
|---|---|
| VPC por defecto | `vpc-0b4f1eb563c2d88f7` |

Subnets (default VPC, todas públicas):

| AZ | Subnet ID | CIDR |
|---|---|---|
| us-east-1a | `subnet-0df1bc4d787ec4da0` | 172.31.0.0/20 |
| us-east-1b | `subnet-070195c236430b77e` | 172.31.80.0/20 |
| us-east-1c | `subnet-07f64aed26eec286d` | 172.31.16.0/20 |
| us-east-1d | `subnet-0b20959fd7a3ee286` | 172.31.32.0/20 |
| us-east-1e | `subnet-04bc441b3bf3deb73` | 172.31.48.0/20 |
| us-east-1f | `subnet-0d7f0cb64c9cc6bb8` | 172.31.64.0/20 |

## Security Groups (1.1)

| Nombre | ID | Reglas |
|---|---|---|
| `shopbench-lambda-sg` | `sg-0010fc86d6e527aa8` | Sin inbound. Outbound: allow-all por defecto (cubre 5432/6379) |
| `shopbench-rds-sg` | `sg-06a1bdde62c0d2718` | Inbound 5432 desde lambda-sg y desde sí mismo (proxy→rds) |
| `shopbench-redis-sg` | `sg-01b0bb445d158a274` | Inbound 6379 desde lambda-sg |

## RDS PostgreSQL (1.2)

| Campo | Valor |
|---|---|
| Identificador | `shopbench-db` |
| Estado | `available` |
| Endpoint | `shopbench-db.cefg84c4kwhq.us-east-1.rds.amazonaws.com` |
| Puerto | 5432 |
| Engine | PostgreSQL 16.13, `db.t3.micro`, 20 GB gp3, single-AZ, no público |
| Subnet group | `shopbench-db-subnets` |
| Master user | `shopbench_admin` · BD inicial `shopbench` |

⚠️ Pendiente: cargar el esquema (`scripts/init.sql`, 4 tablas) — tareas 1.2.3/1.2.4.

## RDS Proxy (1.3) — ✅ CREADO (tras upgrade a Paid plan)

La cuenta se actualizó de **Free plan** a **Paid plan** (2026-06-23) para habilitar RDS Proxy,
que el Free plan bloqueaba con `FreeTierRestrictionError`. Costo cubierto por créditos AWS
(USD 100 + 100); ~USD 0.03/h solo mientras el proxy existe — borrar entre sesiones con
`scripts/aws-stop-all.sh`.

| Campo | Valor |
|---|---|
| Nombre | `shopbench-proxy` |
| Estado | `available` |
| **Endpoint (DB_HOST en AWS)** | `shopbench-proxy.proxy-cefg84c4kwhq.us-east-1.rds.amazonaws.com` |
| Puerto | 5432 |
| Auth | Secrets Manager + IAM auth REQUERIDO, TLS requerido |
| Target | `shopbench-db` |

- Secret: `arn:aws:secretsmanager:us-east-1:051918171523:secret:shopbench/rds/credentials-dWgmze`
- IAM Role: `arn:aws:iam::051918171523:role/shopbench-rds-proxy-role`

> ⚠️ Las Lambdas se conectan a este endpoint del **proxy**, NO al endpoint directo de RDS.

## ElastiCache Redis (1.4)

| Campo | Valor |
|---|---|
| Cluster | `shopbench-redis` |
| Estado | `available` |
| Endpoint | `shopbench-redis.kqlc40.0001.use1.cache.amazonaws.com` |
| Puerto | 6379 |
| Engine | Redis 7.1, `cache.t3.micro`, 1 nodo |
| Subnet group | `shopbench-redis-subnets` |

## Secrets / IAM

- Secret `shopbench/rds/credentials` → `...credentials-dWgmze` (username/password master RDS)
- IAM Role `shopbench-rds-proxy-role` (lee el secret; KMS decrypt vía secretsmanager)
- Política inline `ShopbenchSecretsManager` añadida al usuario `shopbench-deploy`
  (faltaba en Fase 0; scoped a `shopbench/*`)

## Despliegue serverless (Fase 8)

| Campo | Valor |
|---|---|
| Stack CloudFormation | `shopbench-serverless-dev` (CREATE_COMPLETE) |
| **API base (dev)** | `https://evngncxjlk.execute-api.us-east-1.amazonaws.com` |
| Funciones | 15 Lambdas (14 endpoints + presign) + layer `common:1` |
| Bucket CSV | `shopbench-csv-uploads-dev` (lifecycle 1 día) |
| VPC endpoint S3 | `vpce-0521c51fb7dd37fc1` (gateway, gratis) |
| VPC endpoint CloudWatch Logs | `vpce-0427da9a5e0710f51` (interface, a/b/c, private DNS) — para Lambda Insights sin NAT (Fase 10). SG `CloudWatchLogsEndpointSG` (443 desde Lambda SG). Definido en `serverless.ts`. |
| Lambda Insights | layer `LambdaInsightsExtension:64` en las 14 Lambdas + managed policy `CloudWatchLambdaInsightsExecutionRolePolicy`. EMF → `/aws/lambda-insights` → namespace `LambdaInsights`. |
| **Tiempo de despliegue (H3)** | **386s** (`serverless deploy` desde cero) |
| Lambda SG | `sg-0010fc86d6e527aa8` · subnets a/b/c |
| Conexión a RDS | vía RDS Proxy con TLS (`DB_SSL=true`), auth por Secrets (IAM disabled) |

**Smoke test (8/8 OK):** register → login → create product → list → create order →
invoice (PDF) → reports/sales → reports/top-products. Ver `scripts/smoke-test.sh`.

⚠️ Gotcha (Fase 10): `aws-start-all.sh` recreaba el RDS Proxy con `IAMAuth=REQUIRED`,
pero el código conecta con usuario/contraseña → fallaba con *"IAM authentication failed for
the role shopbench_admin"*. Corregido a `IAMAuth=DISABLED` en el script. Tras recrear el
Proxy, su target queda `UNAVAILABLE` (`PENDING_PROXY_CAPACITY`) ~5 min antes de aceptar
conexiones; esperar a `AVAILABLE` antes de desplegar/probar.

⚠️ Warning conocido: `catalog-bulk` tiene timeout 60s pero HTTP API limita a 30s.
Aceptable porque la carga masiva es asíncrona vía S3; revisar si se mide ese endpoint.

### Permisos añadidos al usuario `shopbench-deploy` en Fase 8
- `AmazonS3FullAccess` (bucket de artefactos de serverless + bucket de la app).

## Costos / alarmas (1.5)

- SNS topic `shopbench-billing-alerts` → email `anthonyloor462@gmail.com` (⚠️ confirmar suscripción)
- CloudWatch alarm `shopbench-billing-over-10usd` (AWS/Billing, umbral USD 10)
