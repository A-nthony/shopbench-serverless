# ShopBench Serverless

Tercera arquitectura del caso de estudio experimental para tesis de comparación de arquitecturas cloud (monolito vs microservicios vs serverless).

## 14 Lambdas

| Lambda | Endpoint | Memoria | Timeout |
|--------|----------|---------|---------|
| auth-register | POST /auth/register | 512 MB | 10s |
| auth-login | POST /auth/login | 512 MB | 10s |
| auth-me | GET /auth/me | 256 MB | 5s |
| catalog-list | GET /products | 256 MB | 5s |
| catalog-get | GET /products/:id | 256 MB | 5s |
| catalog-search | GET /products/search | 512 MB | 10s |
| catalog-create | POST /products | 512 MB | 10s |
| catalog-bulk | POST /products/bulk | 1024 MB | 60s |
| orders-create | POST /orders | 1024 MB | 30s |
| orders-get | GET /orders/:id | 256 MB | 5s |
| orders-list | GET /orders/user/:userId | 512 MB | 10s |
| orders-invoice | POST /orders/invoice | 1024 MB | 30s |
| reports-sales | GET /reports/sales | 1024 MB | 30s |
| reports-top | GET /reports/top-products | 1024 MB | 30s |

## Requisitos AWS

- Cuenta AWS activa
- AWS CLI configurado con perfil `shopbench`
- Serverless Framework v3
- Node.js 20 LTS
- RDS PostgreSQL 16 (aprox. USD 15/mes)
- ElastiCache Redis 7.2 (aprox. USD 12/mes los primeros 12 meses Free Tier)

## Comandos de despliegue

```bash
# Despliegue completo
serverless deploy --stage dev

# Despliegue de función individual
serverless deploy function --function <nombre> --stage dev

# Desarrollo local
serverless offline

# Empaquetado sin desplegar
serverless package --stage dev
```
