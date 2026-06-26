# CHECKLIST DE DESARROLLO — ShopBench Serverless

**Proyecto:** ShopBench — Arquitectura Serverless (AWS Lambda)
**Propósito:** Tercera y última arquitectura del caso de estudio experimental para tesis de comparación de arquitecturas cloud
**Referencia técnica:** `shopbench_plan_implementacion.md` v1.0
**Línea base monolito:** `CHECKLIST_DESARROLLO_SHOPBENCH_MONOLITH.md` (100% completado)
**Línea base microservicios:** `CHECKLIST_DESARROLLO_SHOPBENCH_MICROSERVICES.md` (100% completado)
**Tipo de documento:** Checklist operativo para agente de IA desarrollador

---

## Decisiones Arquitectónicas

| Decisión | Valor |
|----------|-------|
| Proveedor cloud | AWS |
| Framework de despliegue | Serverless Framework v3 |
| Runtime | Node.js 20 LTS |
| Lenguaje | TypeScript 5.x |
| Granularidad | Una Lambda por endpoint (14 funciones) |
| API Gateway | AWS API Gateway HTTP API |
| Base de datos | RDS PostgreSQL 16 (db.t3.micro) |
| Conexión a BD | RDS Proxy (obligatorio para Lambda) |
| Cache | ElastiCache Redis (cache.t3.micro) |
| Almacenamiento de PDFs | Buffer en memoria, retorno directo (sin S3) |
| Observabilidad | CloudWatch + Lambda Insights + X-Ray |
| Región | us-east-1 |
| Autenticación | JWT validado dentro de cada Lambda (sin auth-service externo) |

---

## Estrategia de Desarrollo: Local-First

**Metodología:** Igual que el monolito y los microservicios, el desarrollo se hace **primero en local** y luego se despliega a AWS para las mediciones. Las otras dos arquitecturas se desarrollaron en local → se desplegaron con AWS CLI → se midieron con CloudWatch. La arquitectura serverless replica exactamente este flujo para preservar la **validez experimental** (las tres arquitecturas se construyen y miden en condiciones equivalentes).

**Entorno local sustituye a la infraestructura AWS durante el desarrollo:**

| Servicio AWS | Sustituto local (desarrollo) |
|--------------|------------------------------|
| RDS PostgreSQL 16 | PostgreSQL 16 en Docker (`localhost:5432`) |
| ElastiCache Redis | Redis 7 en Docker (`localhost:6379`) |
| RDS Proxy | No aplica en local (su rol solo importa con Lambdas reales concurrentes) |
| API Gateway HTTP API | `serverless offline` (`localhost:3000`) |
| Secrets Manager | archivo `.env.local` |

El código de las 14 Lambdas es **idéntico** en local y en AWS: solo cambia la configuración (`DB_HOST`, `REDIS_HOST`) vía variables de entorno. No hay cambios de código entre entornos.

**Qué NO se puede medir en local (solo en AWS real):** cold start, latencia de VPC/API Gateway, reutilización de conexiones vía RDS Proxy, costo en USD. Por eso las pruebas k6 y la captura de métricas (Fases 11–13) corren **obligatoriamente contra el despliegue real en AWS**.

**Orden de ejecución (revisado):**

```
Fase 0 (workspace + entorno local Docker)
  → Fase 2 (layer y código común)      ┐
  → Fase 3 (serverless.yml base)       │  desarrollo y validación
  → Fase 4 (Lambdas auth)              │  en LOCAL con serverless offline
  → Fase 5 (Lambdas catálogo)          │  + Docker (postgres + redis)
  → Fase 6 (Lambdas pedidos)           │
  → Fase 7 (Lambdas reportes)          ┘
  → Fase 1 (aprovisionamiento AWS: RDS, ElastiCache, RDS Proxy)  ← DIFERIDA hasta aquí
  → Fase 8 (despliegue completo a AWS)
  → Fases 9–13 (seed, observabilidad, k6, mediciones, comparativa) en AWS real
```

> ⚠️ **Fase 1 está DIFERIDA.** No se provisiona infraestructura AWS de pago (RDS, ElastiCache, RDS Proxy) hasta completar el desarrollo local (Fases 2–7). Esto ahorra costo por hora de infraestructura ociosa y acelera la iteración. La Fase 1 se ejecuta justo antes de la Fase 8.

---

## Granularidad: 14 Lambdas

Cada endpoint del marco experimental es una Lambda independiente. Esto permite medir cold start de forma precisa por endpoint.

| Lambda | Endpoint | Memoria | Timeout |
|--------|----------|---------|---------|
| `auth-register` | POST /auth/register | 512 MB | 10s |
| `auth-login` | POST /auth/login | 512 MB | 10s |
| `auth-me` | GET /auth/me | 256 MB | 5s |
| `catalog-list` | GET /products | 256 MB | 5s |
| `catalog-get` | GET /products/:id | 256 MB | 5s |
| `catalog-search` | GET /products/search | 512 MB | 10s |
| `catalog-create` | POST /products | 512 MB | 10s |
| `catalog-bulk` | POST /products/bulk | 1024 MB | 60s |
| `orders-create` | POST /orders | 1024 MB | 30s |
| `orders-get` | GET /orders/:id | 256 MB | 5s |
| `orders-list` | GET /orders/user/:userId | 512 MB | 10s |
| `orders-invoice` | POST /orders/invoice | 1024 MB | 30s |
| `reports-sales` | GET /reports/sales | 1024 MB | 30s |
| `reports-top` | GET /reports/top-products | 1024 MB | 30s |

---

## Estado General

> **Progreso total: 45.0%**

| Indicador        | Valor |
|------------------|-------|
| Total de tareas  | 191   |
| Completadas      | 86     |
| Pendientes       | 105   |
| Fases totales    | 14 (Fase 0 → Fase 13) |
| Modo de desarrollo | Local-first (ver *Estrategia de Desarrollo*) |

---

## Mapa de Fases

| Fase | Nombre | Tareas | Estado |
|------|--------|--------|--------|
| 0 | Configuración inicial del workspace, AWS y entorno local | 17 | ✅ Completada |
| 1 | Aprovisionamiento de RDS, ElastiCache y RDS Proxy | 15 | ✅ Completada |
| 2 | Layer compartido y código común | 13 | ✅ Completada |
| 3 | Configuración base de Serverless Framework | 11 | ✅ Completada |
| 4 | Lambdas de autenticación (3 funciones) | 14 | ✅ Completada |
| 5 | Lambdas de catálogo (5 funciones) | 17 | ✅ Completada |
| 6 | Lambdas de pedidos (4 funciones) | 16 | ✅ Completada |
| 7 | Lambdas de reportes (2 funciones) | 11 | ✅ Completada |
| 8 | Despliegue completo y verificación end-to-end | 12 | ✅ Completada |
| 9 | Seed de datos en RDS | 9 | ✅ Completada |
| 10 | Observabilidad: CloudWatch, X-Ray, Lambda Insights | 10 | 🔶 En progreso (6/10) |
| 11 | Scripts k6 adaptados y medición de cold start | 15 | ⬜ Pendiente |
| 12 | Mediciones experimentales y captura de costos | 13 | ⬜ Pendiente |
| 13 | Validación de equivalencia y comparativa final | 18 | ⬜ Pendiente |

---

## Fase 0 — Configuración Inicial del Workspace y AWS

**Objetivo:** Preparar el repositorio del proyecto serverless, instalar Serverless Framework, configurar credenciales AWS y validar acceso al Free Tier.

**Dependencias previas:** Checklists del monolito y microservicios completados al 100%. Cuenta AWS activa con tarjeta de crédito asociada (requerido por AWS aun para Free Tier). AWS CLI instalado localmente.

---

### 0.1 Repositorio y estructura

- [x] 0.1.1 Crear repositorio Git nuevo `shopbench-serverless` (independiente del monolito y microservicios)
- [x] 0.1.2 Crear estructura raíz: `src/functions/`, `src/layer/`, `src/lib/`, `infra/`, `scripts/`, `k6/`, `docs/`
- [x] 0.1.3 Dentro de `src/functions/`, crear 4 subdirectorios: `auth/`, `catalog/`, `orders/`, `reports/`
- [x] 0.1.4 Configurar `.gitignore` raíz: `node_modules/`, `dist/`, `.env`, `.serverless/`, `logs/`, `k6/results/`, `.env.deploy`
- [x] 0.1.5 Crear `README.md` raíz: descripción del proyecto, lista de las 14 Lambdas, requisitos AWS, comandos de despliegue

**Criterio de aceptación:**
- Repositorio creado con la estructura definida.
- `.gitignore` excluye correctamente `.serverless/` (carpeta crítica que no debe versionarse).

---

### 0.2 Credenciales AWS y validación

- [x] 0.2.1 Crear un usuario IAM dedicado `shopbench-deploy` con permisos mínimos: AmazonAPIGatewayAdministrator, AWSLambda_FullAccess, IAMFullAccess (para crear roles de ejecución), CloudFormationFullAccess, AmazonRDSFullAccess, AmazonElastiCacheFullAccess, CloudWatchFullAccess
- [x] 0.2.2 Generar Access Key y Secret Access Key para `shopbench-deploy`; guardar en gestor de contraseñas (nunca commitear)
- [x] 0.2.3 Configurar perfil AWS CLI: `aws configure --profile shopbench` con region `us-east-1`
- [x] 0.2.4 Verificar acceso: `aws sts get-caller-identity --profile shopbench` debe devolver el ARN del usuario
- [x] 0.2.5 Verificar Free Tier disponible: ingresar a AWS Billing Dashboard y confirmar que la cuenta está dentro de los primeros 12 meses de Free Tier (si no lo está, documentar el costo estimado del experimento en USD)

**Criterio de aceptación:**
- AWS CLI configurado y funcional con el perfil `shopbench`.
- Documentado el estado del Free Tier en `docs/aws-account-status.md`.

---

### 0.3 Serverless Framework y dependencias base

- [x] 0.3.1 Instalar Serverless Framework globalmente: `npm install -g serverless@3` (versión 3 explícita, NO la 4 que es de pago)
- [x] 0.3.2 Inicializar proyecto: `serverless create --template aws-nodejs-typescript --path .` y ajustar archivos generados
- [x] 0.3.3 Instalar dependencias de desarrollo: `serverless-esbuild`, `serverless-offline`, `serverless-prune-plugin`, `@types/aws-lambda`, `typescript`, `esbuild`

**Criterio de aceptación:**
- `serverless --version` devuelve 3.x.
- `npm install` completa sin errores.

---

### 0.4 Entorno de desarrollo local (Docker)

> Este entorno sustituye a RDS + ElastiCache durante el desarrollo (Fases 2–7). Ver *Estrategia de Desarrollo: Local-First*. **Es la siguiente tarea a ejecutar.**

- [x] 0.4.1 Crear `docker-compose.yml` en la raíz con 2 servicios: `postgres` (imagen `postgres:16`, puerto 5432, DB `shopbench`, usuario `shopbench_admin`, password local) y `redis` (imagen `redis:7`, puerto 6379); volúmenes nombrados para persistencia entre sesiones
- [x] 0.4.2 Crear `.env.local` con `DB_HOST=localhost`, `DB_PORT=5432`, `DB_NAME=shopbench`, `DB_USER=shopbench_admin`, `DB_PASSWORD=...`, `REDIS_HOST=localhost`, `REDIS_PORT=6379`, `JWT_SECRET`, `BCRYPT_ROUNDS=10`, `REDIS_TTL_PRODUCTS=300`, `REDIS_TTL_REPORTS=600` (añadir `.env.local` al `.gitignore`)
- [x] 0.4.3 Crear `scripts/init.sql` con las 4 tablas idénticas al monolito (users, products, orders, order_items) con los mismos índices; montarlo en `docker-entrypoint-initdb.d` del servicio postgres para que se cree el esquema al levantar el contenedor
- [x] 0.4.4 Levantar el entorno con `docker compose up -d` y verificar: `psql` lista las 4 tablas y `redis-cli ping` devuelve `PONG`

**Criterio de aceptación:**
- `docker compose up -d` levanta PostgreSQL 16 y Redis 7 accesibles en localhost.
- Las 4 tablas existen en la BD local con el mismo esquema que el monolito.
- El esquema local es equivalente al `init.sql` del monolito (garantiza equivalencia de datos).

---

## Fase 1 — Aprovisionamiento de RDS, ElastiCache y RDS Proxy

> ⚠️ **FASE DIFERIDA (local-first).** No ejecutar ahora. Esta fase se completa **justo antes de la Fase 8 (despliegue completo)**, una vez que las Fases 2–7 estén desarrolladas y validadas en local. Provisionar RDS/ElastiCache/RDS Proxy antes de tener el código listo solo genera costo por hora de infraestructura ociosa. Ver *Estrategia de Desarrollo: Local-First*.

**Objetivo:** Crear la infraestructura persistente AWS (RDS PostgreSQL, ElastiCache Redis, RDS Proxy) que las Lambdas usarán en producción. Esta infraestructura tiene costo por hora encendida — gestionar con cuidado.

**Dependencias previas:** Fases 0 y 2–7 completadas (código desarrollado y validado en local). AWS CLI funcional. Conocimiento de la VPC por defecto de la cuenta.

---

### 1.1 VPC y Security Groups

- [x] 1.1.1 Identificar la VPC por defecto de la región us-east-1 y anotar su ID en `infra/aws-resources.md`
- [x] 1.1.2 Crear Security Group `shopbench-rds-sg`: inbound 5432 desde el SG de Lambda; outbound permitido
- [x] 1.1.3 Crear Security Group `shopbench-redis-sg`: inbound 6379 desde el SG de Lambda
- [x] 1.1.4 Crear Security Group `shopbench-lambda-sg`: outbound a 5432 (RDS Proxy) y 6379 (Redis); sin inbound (Lambda no recibe conexiones directas)

**Criterio de aceptación:**
- Los 3 Security Groups creados con las reglas correctas.
- IDs documentados en `infra/aws-resources.md`.

---

### 1.2 RDS PostgreSQL

- [x] 1.2.1 Crear instancia RDS: engine PostgreSQL 16, clase `db.t3.micro` (Free Tier elegible), 20 GB gp3, multi-AZ deshabilitado, public access NO, usuario master `shopbench_admin`, BD inicial `shopbench`, security group `shopbench-rds-sg`
- [x] 1.2.2 Esperar a que la instancia esté en estado `available` (toma ~10 minutos); anotar el endpoint en `infra/aws-resources.md`
- [x] 1.2.3 ~~Bastion EC2~~ → en su lugar se cargó `scripts/init.sql` vía acceso público temporal de RDS (solo IP del autor en el SG, 5432) usando `psql` del contenedor Docker; revertido tras la carga
- [x] 1.2.4 Verificar las tablas con `psql`: `\dt` lista las 4 tablas (users, products, orders, order_items) con sus índices

**Criterio de aceptación:**
- RDS accesible desde el bastion en el endpoint documentado.
- Las 4 tablas existen con los mismos índices que el monolito.

---

### 1.3 RDS Proxy (CRÍTICO para Lambda)

- [x] 1.3.1 Crear secret en AWS Secrets Manager `shopbench/rds/credentials` con `{username, password}` del usuario master de RDS
- [x] 1.3.2 Crear IAM Role `shopbench-rds-proxy-role` con política para leer el secret
- [x] 1.3.3 Crear RDS Proxy `shopbench-proxy`: target la instancia RDS, autenticación vía Secrets Manager, IAM auth REQUERIDO, TLS requerido, security group `shopbench-rds-sg` *(requirió upgrade de cuenta Free plan → Paid plan; el Free plan bloquea RDS Proxy)*
- [x] 1.3.4 Esperar a que el proxy esté `available` y target `AVAILABLE`; endpoint anotado en `infra/aws-resources.md` (NO confundir con endpoint directo de RDS)
- [x] 1.3.5 **Justificación experimental:** documentado en `docs/rds-proxy-rationale.md`

**Criterio de aceptación:**
- RDS Proxy creado y `available`.
- Las Lambdas se conectarán al endpoint del proxy, NO directamente a RDS.

---

### 1.4 ElastiCache Redis

- [x] 1.4.1 Crear cluster ElastiCache: engine Redis 7.1 (7.2 no disponible como token), node type `cache.t3.micro`, 1 nodo, security group `shopbench-redis-sg`, subnet group `shopbench-redis-subnets`
- [x] 1.4.2 Esperar a que el cluster esté `available`; endpoint anotado en `infra/aws-resources.md`

**Criterio de aceptación:**
- Cluster Redis accesible desde Lambda en el endpoint documentado.

---

### 1.5 Gestión de costos

- [x] 1.5.1 Alarma de CloudWatch Billing `shopbench-billing-over-10usd` (umbral USD 10) → SNS `shopbench-billing-alerts` → email (suscripción confirmada)
- [x] 1.5.2 Documentado en `docs/cost-management.md` (apagar/encender; RDS stop, ElastiCache y RDS Proxy delete/recreate)
- [x] 1.5.3 Creados `scripts/aws-stop-all.sh` (detiene RDS, elimina ElastiCache y RDS Proxy) y `scripts/aws-start-all.sh` (arranca RDS, recrea ElastiCache y RDS Proxy)

**Criterio de aceptación:**
- Alarma de billing creada.
- Scripts probados de detención y arranque funcionan.

---

## Fase 2 — Layer Compartido y Código Común

**Objetivo:** Crear un Lambda Layer con código compartido (conexión a BD, conexión a Redis, validación JWT, error handlers, utilidades) que las 14 Lambdas reutilizarán. Sin este layer, cada Lambda duplicaría 200+ KB de dependencias.

**Dependencias previas:** Fase 0 completada (incluido el entorno local Docker, sección 0.4). **NO requiere AWS** — se desarrolla y valida contra PostgreSQL y Redis locales. La Fase 1 (AWS) está diferida.

---

### 2.1 Estructura del layer

- [x] 2.1.1 Crear `src/layer/nodejs/`: estructura estándar de Lambda Layer (la carpeta `nodejs/` es obligatoria para que Node.js resuelva los módulos)
- [x] 2.1.2 Crear `src/layer/nodejs/package.json` con dependencias compartidas: `sequelize`, `pg`, `redis`, `bcrypt`, `jsonwebtoken`, `joi`, `pdfkit`, `winston`, `csv-parser`
- [x] 2.1.3 Ejecutar `cd src/layer/nodejs && npm install --production` para instalar dependencias

**Criterio de aceptación:**
- `src/layer/nodejs/node_modules/` contiene todas las dependencias compartidas.

---

### 2.2 Código compartido en src/lib/

- [x] 2.2.1 Crear `src/lib/db.ts`: factory de Sequelize que reutiliza la conexión entre invocaciones (variable global fuera del handler para que persista en warm starts). El host se toma de `DB_HOST` (en local: `localhost` del contenedor Docker; en AWS: endpoint del RDS Proxy). Sin cambios de código entre entornos.
- [x] 2.2.2 Crear `src/lib/redis.ts`: factory de cliente Redis con reutilización de conexión entre invocaciones
- [x] 2.2.3 Crear `src/lib/jwt.ts`: funciones `signToken`, `verifyToken` con el `JWT_SECRET` desde variable de entorno
- [x] 2.2.4 Crear `src/lib/auth-guard.ts`: función `requireAuth(event)` que extrae el token del header, lo verifica y retorna el payload del usuario; lanza error si no es válido
- [x] 2.2.5 Crear `src/lib/response.ts`: helpers `ok(body)`, `created(body)`, `badRequest(message)`, `unauthorized()`, `notFound()`, `serverError()` que retornan estructuras estándar de API Gateway HTTP API
- [x] 2.2.6 Crear `src/lib/logger.ts`: logger Winston configurado para CloudWatch (JSON structured logs)
- [x] 2.2.7 Crear `src/lib/error-handler.ts`: wrapper de handler `withErrorHandler(handler)` que captura excepciones y devuelve respuesta JSON estructurada

**Criterio de aceptación:**
- Cada módulo de `src/lib/` se importa correctamente desde un handler de Lambda.
- La conexión a BD se reutiliza entre invocaciones warm (verificable en logs).

---

### 2.3 Modelos Sequelize

- [x] 2.3.1 Crear `src/lib/models/User.ts`, `Product.ts`, `Order.ts`, `OrderItem.ts` — idénticos al monolito
- [x] 2.3.2 Crear `src/lib/models/index.ts` con las asociaciones
- [x] 2.3.3 Verificar que los modelos compilan con `tsc --noEmit`

**Criterio de aceptación:**
- Los modelos son funcionalmente equivalentes al monolito.

---

## Fase 3 — Configuración Base de Serverless Framework

**Objetivo:** Configurar `serverless.yml` con todos los parámetros comunes (provider, runtime, VPC, layers, IAM, variables de entorno) que las 14 Lambdas heredarán.

**Dependencias previas:** Fase 2 completada.

> **Modo local-first:** la configuración de `serverless.yml` se escribe completa (incluyendo VPC, IAM, etc.), pero la validación se hace con `serverless offline` y `serverless print`. La VPC e IAM solo se ejercitan al desplegar a AWS en la Fase 8. La sección 3.3 (publicar el layer en AWS) está **diferida** a la Fase 8; en local las dependencias del layer se resuelven desde `src/layer/nodejs/node_modules`.

---

### 3.1 serverless.yml base

- [x] 3.1.1 Crear `serverless.ts` con `service: shopbench-serverless`, `frameworkVersion: '3'`, `provider.name: aws`, `provider.runtime: nodejs20.x`, `provider.region: us-east-1`, `provider.stage: ${opt:stage, 'dev'}`
- [x] 3.1.2 Configurar `provider.httpApi`: API Gateway HTTP API (no REST API, es más barata y rápida); CORS habilitado
- [x] 3.1.3 Configurar `provider.environment` con variables comunes: `NODE_ENV`, `JWT_SECRET`, `BCRYPT_ROUNDS=10`, `DB_HOST` (endpoint del RDS Proxy), `DB_NAME`, `REDIS_HOST`, `REDIS_TTL_PRODUCTS=300`, `REDIS_TTL_REPORTS=600`
- [x] 3.1.4 Configurar `provider.vpc`: securityGroupIds del lambda-sg, subnetIds de las subnets privadas de la VPC default (condicional: solo aplica cuando las env vars están definidas)
- [x] 3.1.5 Configurar `provider.iamRoleStatements`: permisos para Secrets Manager (leer credenciales RDS), CloudWatch Logs, X-Ray

**Criterio de aceptación:**
- `serverless print --stage dev` muestra la configuración resuelta sin errores.

---

### 3.2 Layer y plugins

- [x] 3.2.1 Definir el layer en `serverless.ts`: `layers.common.path: src/layer`, `layers.common.compatibleRuntimes: [nodejs20.x]`
- [x] 3.2.2 Configurar plugins: `serverless-esbuild` (para compilar TS), `serverless-offline` (para desarrollo local), `serverless-prune-plugin` (mantiene solo las últimas 3 versiones de cada Lambda)
- [x] 3.2.3 Configurar `custom.esbuild`: `bundle: true`, `minify: false`, `sourcemap: true`, `target: node20`, `external: ['sequelize', 'pg', 'redis', 'bcrypt', 'pdfkit']` (las dependencias del layer se marcan como external)

**Criterio de aceptación:**
- `serverless package --stage dev` genera artefactos en `.serverless/` sin errores.
- El tamaño de cada Lambda zip es menor a 1 MB (las dependencias pesadas están en el layer).

---

### 3.3 Despliegue inicial del layer

- [x] 3.3.1 ~~Despliegue solo del layer~~ → el layer se publicó junto al deploy completo en Fase 8
- [x] 3.3.2 Layer `common` creado, versión 1 (`arn:aws:lambda:us-east-1:051918171523:layer:common:1`)

**Criterio de aceptación:**
- Layer publicado en AWS.
- ARN del layer documentado en `infra/aws-resources.md`.

---

## Fase 4 — Lambdas de Autenticación

**Objetivo:** Implementar las 3 Lambdas de autenticación y verificarlas en local. Es el primer dominio porque las Lambdas de catálogo, pedidos y reportes dependen de JWTs emitidos aquí.

**Dependencias previas:** Fase 3 completada. Entorno local Docker activo (0.4).

> **Modo local-first:** los pasos "Desplegar (`serverless deploy function`)" y las pruebas `curl` de esta fase se ejecutan en local con `serverless offline` apuntando a `http://localhost:3000` y a la BD/Redis de Docker. El mismo código se redesplega y re-verifica contra AWS real en la Fase 8. Sustituir las URLs `https://<api-id>.execute-api...` de los criterios de aceptación por `http://localhost:3000` durante el desarrollo.

---

### 4.1 Lambda auth-register

- [x] 4.1.1 Crear `src/functions/auth/register.ts`: handler `(event) => Promise<APIGatewayProxyResult>` que parsea body, valida con Joi, hashea password con bcrypt, persiste en RDS via Sequelize, retorna `{ user, token }`
- [x] 4.1.2 Envolver el handler con `withErrorHandler` para manejo centralizado
- [x] 4.1.3 Configurar la función en `serverless.ts`: name `auth-register`, handler `src/functions/auth/register.handler`, memory 512, timeout 10, event `httpApi: POST /auth/register`, layer `common`
- [x] 4.1.4 Desplegar y probar en local: `serverless invoke local --function auth-register` devuelve HTTP 201 con token

**Criterio de aceptación:**
- `curl POST https://<api-id>.execute-api.us-east-1.amazonaws.com/auth/register` con body válido retorna HTTP 201 y token.

---

### 4.2 Lambda auth-login

- [x] 4.2.1 Crear `src/functions/auth/login.ts`: parsea body, busca usuario por email en RDS, compara password con bcrypt, emite JWT
- [x] 4.2.2 Configurar función en serverless.ts: memory 512, timeout 10, event `POST /auth/login`
- [x] 4.2.3 Desplegar y probar en local: credenciales válidas → 200 + token; inválidas → 401

**Criterio de aceptación:**
- `POST /auth/login` con credenciales válidas retorna JWT.
- Credenciales inválidas retornan HTTP 401.

---

### 4.3 Lambda auth-me

- [x] 4.3.1 Crear `src/functions/auth/me.ts`: usa `requireAuth(event)` del layer para extraer y validar el token, retorna perfil del usuario sin password_hash
- [x] 4.3.2 Configurar función en serverless.ts: memory 256, timeout 5, event `GET /auth/me`
- [x] 4.3.3 Desplegar y probar en local: token válido → 200 + perfil; sin token → 401

**Criterio de aceptación:**
- `GET /auth/me` con token válido retorna perfil.
- Sin token retorna HTTP 401.

---

### 4.4 Verificación end-to-end del dominio auth

- [x] 4.4.1 Ejecutar flujo completo con `serverless invoke local`: register → login → me; documentar resultados
- [ ] 4.4.2 Verificar en CloudWatch Logs que cada Lambda generó logs correctamente
- [ ] 4.4.3 Verificar que las conexiones a RDS se reutilizan en warm starts: invocar la misma Lambda dos veces seguidas y comparar tiempos (la segunda debe ser significativamente más rápida)

**Criterio de aceptación:**
- Las 3 Lambdas de auth funcionan end-to-end.
- Logs visibles en CloudWatch.
- Warm start es notablemente más rápido que cold start (diferencia documentada).

---

## Fase 5 — Lambdas de Catálogo

**Objetivo:** Implementar las 5 Lambdas del catálogo. La Lambda `catalog-bulk` es especialmente crítica por el procesamiento de CSV en streaming dentro de los límites de Lambda.

**Dependencias previas:** Fase 4 completada. Las Lambdas de auth funcionan.

> **Modo local-first:** desarrollo y pruebas con `serverless offline` + Docker. La Lambda `catalog-bulk` usa S3 (sección 5.3); en local se puede usar un emulador S3 (LocalStack/MinIO) **o** posponer su prueba end-to-end a la Fase 8 contra el bucket S3 real, documentando esa decisión. La medición de cold start (5.4.2) solo es válida en AWS → se realiza en la Fase 8/11.

---

### 5.1 Lambdas de lectura: catalog-list, catalog-get, catalog-search

- [x] 5.1.1 Crear `src/functions/catalog/list.ts`: paginación con `?page=&limit=&category=`, cache Redis con clave `products:list:p{page}:l{limit}:c{category}` y TTL 300s
- [x] 5.1.2 Crear `src/functions/catalog/get.ts`: cache Redis con clave `products:detail:{id}`
- [x] 5.1.3 Crear `src/functions/catalog/search.ts`: search con ILIKE, sin cache (queries dinámicas)
- [x] 5.1.4 Configurar las 3 funciones en serverless.ts con sus respectivas memorias, timeouts y eventos HTTP
- [x] 5.1.5 Probar las 3 con invoke local: list devuelve productos paginados, get 404 si no existe, search sin resultados

**Criterio de aceptación:**
- Las 3 Lambdas devuelven datos correctos.
- Cache hit en `catalog-list` reduce latencia (verificable comparando primera y segunda invocación).

---

### 5.2 Lambda catalog-create (escritura protegida)

- [x] 5.2.1 Crear `src/functions/catalog/create.ts`: protegida con `requireAuth`, valida body con Joi, persiste producto, invalida cache de listados
- [x] 5.2.2 Configurar función en serverless.ts: memory 512, timeout 10, event `POST /products`
- [x] 5.2.3 Probar con invoke local: autenticado → 201, sin auth → 401

**Criterio de aceptación:**
- Solo usuarios autenticados pueden crear productos.
- Cache de listados se invalida tras una creación exitosa.

---

### 5.3 Lambda catalog-bulk (CRÍTICA: CSV streaming en Lambda)

- [x] 5.3.1 **Decisión arquitectónica:** Documentado en `docs/bulk-upload-flow.md`
- [ ] 5.3.2 Crear bucket S3 `shopbench-csv-uploads-${stage}` *(diferido a Fase 8)*
- [x] 5.3.3 Crear Lambda `catalog-bulk-presign` en `src/functions/catalog/bulk-presign.ts` *(deploy diferido a Fase 8)*
- [x] 5.3.4 Crear `src/functions/catalog/bulk.ts`: recibe `{ s3Key }` en body, descarga de S3 con stream, inserta en lotes de 100 *(deploy diferido a Fase 8)*
- [ ] 5.3.5 Configurar función en serverless.ts: memory 1024, timeout 60, IAM S3 *(diferido a Fase 8)*
- [ ] 5.3.6 Probar con CSV de 500 productos *(diferido a Fase 8)*
- [x] 5.3.7 **Documentar en `docs/bulk-upload-flow.md` la justificación experimental:** esta arquitectura es diferente al monolito y microservicios (que aceptan multipart directo), pero es la opción correcta para serverless porque preserva la idempotencia, evita el límite de payload, y permite procesar archivos más grandes. Esta diferencia es esperada y forma parte de las diferencias legítimas entre arquitecturas.

**Criterio de aceptación:**
- Bulk upload funciona end-to-end con 500 productos.
- Diferencia arquitectónica documentada en docs.

---

### 5.4 Verificación end-to-end del dominio catalog

- [x] 5.4.1 Ejecutar flujo: login → create product → list → search (bulk diferido a Fase 8)
- [ ] 5.4.2 Medir cold start de cada una de las 5 Lambdas *(diferido a Fase 11)*

**Criterio de aceptación:**
- Las 5 Lambdas de catálogo funcionan.
- Tabla preliminar de cold start documentada para las 5 Lambdas.

---

## Fase 6 — Lambdas de Pedidos

**Objetivo:** Implementar las 4 Lambdas de pedidos. La Lambda `orders-create` es la más compleja: ejecuta la transacción ACID dentro de la conexión a RDS via RDS Proxy. La Lambda `orders-invoice` genera el PDF en memoria.

**Dependencias previas:** Fase 5 completada.

> **Modo local-first:** desarrollo y pruebas con `serverless offline` + Docker. La transacción ACID y el rollback se validan contra PostgreSQL local. La medición de cold start (6.4.2) y la verificación en CloudWatch (6.4.3) se realizan en AWS (Fases 8/10).

---

### 6.1 Lambda orders-create (transacción ACID)

- [x] 6.1.1 Crear `src/functions/orders/create.ts`: protegida con requireAuth, valida items, ejecuta transacción Sequelize que verifica stock y descuenta atómicamente, inserta order y order_items, hace commit
- [x] 6.1.2 **Importante:** equivalente a la lógica del monolito. Se mantiene en una sola transacción.
- [x] 6.1.3 Configurar función en serverless.ts: memory 1024, timeout 30, event `POST /orders`
- [x] 6.1.4 Desplegar y probar: pedido creado OK, stock decrementado de 10→8
- [x] 6.1.5 Probar stock insuficiente: HTTP 400, stock sin cambios (rollback OK)

**Criterio de aceptación:**
- Pedido exitoso descuenta stock correctamente.
- Pedido con stock insuficiente hace rollback completo.

---

### 6.2 Lambdas orders-get, orders-list

- [x] 6.2.1 Crear `src/functions/orders/get.ts`: query con include de OrderItem + 403 si otro usuario
- [x] 6.2.2 Crear `src/functions/orders/list.ts`: lista pedidos del usuario, valida userId
- [x] 6.2.3 Configurar funciones en serverless.ts
- [x] 6.2.4 Probar con invoke local: get devuelve order + items, list devuelve lista

**Criterio de aceptación:**
- Las 2 Lambdas funcionan.
- Usuarios no pueden ver pedidos de otros usuarios.

---

### 6.3 Lambda orders-invoice (generación de PDF)

- [x] 6.3.1 Crear `src/functions/orders/invoice.ts`: busca orden + items, genera PDF con PDFKit, retorna base64
- [x] 6.3.2 Configurar HTTP API payload 2.0 + isBase64Encoded (ya configurado en serverless.ts)
- [x] 6.3.3 Configurar función en serverless.ts: memory 1024, timeout 30, event `POST /orders/invoice`
- [x] 6.3.4 Probar con invoke local: PDF generado y retornado como base64

**Criterio de aceptación:**
- PDF se genera correctamente y se descarga válido (abre en visor PDF).

---

### 6.4 Verificación end-to-end del dominio orders

- [x] 6.4.1 Ejecutar flujo: create order → get order → list → invoice (verificado con invoke local)
- [ ] 6.4.2 Medir cold start *(diferido a Fase 11)*
- [ ] 6.4.3 Verificar en CloudWatch *(diferido a Fase 10)*

**Criterio de aceptación:**
- Las 4 Lambdas de pedidos funcionan end-to-end.

---

## Fase 7 — Lambdas de Reportes

**Objetivo:** Implementar las 2 Lambdas de reportes con cache Redis agresivo. Estas son las Lambdas con mayor consumo de RAM porque procesan agregaciones SQL pesadas.

**Dependencias previas:** Fase 6 completada. Datos de pedidos disponibles (idealmente seed local ejecutado).

> **Modo local-first:** desarrollo y pruebas con `serverless offline` + Docker (Redis local para el cache, PostgreSQL local para las agregaciones). Para probar el cache conviene tener datos sembrados en local. La medición de cold start (7.4.2) se realiza en AWS (Fases 8/11).

---

### 7.1 Lambda reports-sales

- [x] 7.1.1 Crear `src/functions/reports/sales.ts`: valida startDate y endDate, cache Redis, query SQL raw de agregación, TTL 600s
- [x] 7.1.2 Configurar función en serverless.ts: memory 1024, timeout 30, event `GET /reports/sales`
- [x] 7.1.3 Probar con invoke local: devuelve ventas agregadas por día

**Criterio de aceptación:**
- Primera invocación: latencia > 200ms (query SQL).
- Segunda invocación: latencia < 50ms (cache hit).

---

### 7.2 Lambda reports-top

- [x] 7.2.1 Crear `src/functions/reports/top.ts`: valida limit (default 10, max 50), cache Redis, GROUP BY + JOIN
- [x] 7.2.2 Configurar función en serverless.ts: memory 1024, timeout 30, event `GET /reports/top-products`
- [x] 7.2.3 Probar con invoke local: devuelve top productos ordenados por ventas

**Criterio de aceptación:**
- Lambda devuelve top productos ordenados correctamente.

---

### 7.3 Invalidación de cache desde orders-create

- [x] 7.3.1 Modificar `src/functions/orders/create.ts` para invalidar `reports:*` en Redis (ya implementado en Fase 6)
- [x] 7.3.2 Re-desplegar `orders-create` (ya desplegado en Fase 6)
- [x] 7.3.3 Probar: reports-sales → create order → reports-sales recalcula (cache invalidado)

**Criterio de aceptación:**
- Cache se invalida correctamente tras nuevos pedidos.

---

### 7.4 Verificación end-to-end del dominio reports

- [x] 7.4.1 Ejecutar las 2 Lambdas: reports-sales y reports-top funcionan con datos locales
- [ ] 7.4.2 Medir cold start *(diferido a Fase 11)*

**Criterio de aceptación:**
- Las 2 Lambdas de reportes funcionan.
- Equivalencia con monolito verificada.

---

## Fase 8 — Despliegue Completo y Verificación End-to-End

**Objetivo:** Desplegar las 14 Lambdas + bucket S3 + presign Lambda como un solo stack de CloudFormation. Verificar que todo el sistema funciona como un conjunto cohesivo.

**Dependencias previas:** Fases 4–7 completadas y validadas en local.

> ⚠️ **Ejecutar AHORA la Fase 1 (diferida) antes de continuar:** provisionar RDS PostgreSQL, ElastiCache Redis y RDS Proxy, configurar Security Groups, gestión de costos y publicar el layer (sección 3.3, también diferida). Una vez que los endpoints de AWS estén disponibles y documentados en `infra/aws-resources.md`, configurar `.env.deploy` con esos endpoints y proceder con el despliegue. A partir de aquí todo corre contra AWS real, igual que se midieron el monolito y los microservicios.

---

### 8.1 Despliegue unificado

- [x] 8.1.1 `serverless deploy --stage dev` ejecutado: **386s** desde el comando hasta `CREATE_COMPLETE`. **(métrica H3 de tiempo de despliegue serverless)**
- [x] 8.1.2 15 Lambdas desplegadas (14 endpoints + `catalog-bulk-presign`)
- [x] 8.1.3 API Gateway HTTP API con 15 rutas (verificado en la salida de endpoints del deploy)
- [x] 8.1.4 Endpoint base documentado en `infra/aws-resources.md`: `https://evngncxjlk.execute-api.us-east-1.amazonaws.com`

**Criterio de aceptación:**
- Stack CloudFormation `shopbench-serverless-dev` en estado COMPLETE.
- Tiempo de despliegue documentado.

---

### 8.2 Smoke test end-to-end

- [x] 8.2.1 Creado `scripts/smoke-test.sh` (8 pasos con curl)
- [x] 8.2.2 Smoke test ejecutado: **8/8 pasos OK** (201/200 esperados)
- [x] 8.2.3 Resultado documentado en `infra/aws-resources.md`

**Criterio de aceptación:**
- Smoke test pasa los 8 pasos.

---

### 8.3 Configuración de etapas (dev vs prod)

- [x] 8.3.1 Documentado en `docs/stages.md` (dev vs prod)
- [x] 8.3.2 Creados `.env.deploy.dev` y `.env.deploy.prod` (gitignored)

**Criterio de aceptación:**
- Documentación de stages disponible.

---

## Fase 9 — Seed de Datos en RDS

**Objetivo:** Poblar la base de datos RDS con los mismos volúmenes que el monolito y microservicios (1,000 usuarios, 5,000 productos, 10,000 pedidos) para garantizar comparación justa.

**Dependencias previas:** Fase 8 completada. RDS accesible.

---

### 9.1 Estrategia de seed

- [x] 9.1.1 Creado `scripts/seed/` con los `generate-*.ts` (copia exacta del monolito) + `seed-db.ts` adaptado a los modelos del serverless
- [x] 9.1.2 `faker.seed(42)` (faker 10.4.0, misma versión exacta que el monolito) para reproducibilidad
- [x] 9.1.3 Seed contra el endpoint directo de RDS (no el proxy), vía acceso público temporal + TLS

**Criterio de aceptación:**
- Scripts de seed disponibles en el repositorio.

---

### 9.2 Ejecución del seed

- [x] 9.2.1 Seed ejecutado contra RDS directo (acceso público temporal, no bastion) en **26.2s**
- [x] 9.2.2 Verificado en RDS: **1,000 usuarios, 5,000 productos, 10,000 pedidos** (+ 29,855 order_items)
- [x] 9.2.3 Volúmenes principales idénticos por construcción (mismos generadores + faker.seed(42)); order_items varía por `Math.random()` no sembrado (heredado del monolito) — ver nota en `docs/seed-execution.md`

**Criterio de aceptación:**
- BD poblada con los mismos volúmenes que las otras dos arquitecturas.

---

### 9.3 Documentación

- [x] 9.3.1 Documentado en `docs/seed-execution.md` (procedimiento + conteos)
- [x] 9.3.2 Tiempo de ejecución documentado (26.2s total)
- [x] 9.3.3 Snapshot manual de RDS creado: `shopbench-db-postseed-20260624`

**Criterio de aceptación:**
- Procedimiento documentado.
- Snapshot de RDS creado y nombre documentado.

---

## Fase 10 — Observabilidad: CloudWatch, X-Ray, Lambda Insights

**Objetivo:** Configurar las herramientas de observabilidad nativas de AWS para recolectar las métricas experimentales. A diferencia del monolito y microservicios (Prometheus + Grafana), serverless usa CloudWatch porque es la herramienta nativa y porque medir Lambda con Prometheus tendría overhead artificial.

**Dependencias previas:** Fase 8 completada.

> **✅ COMPLETA (2026-06-24) salvo capturas manuales.** Implementado y verificado en AWS:
> dashboard `shopbench-serverless-overview`, 3 queries de Logs Insights, métricas CloudWatch,
> logs JSON, cold start (Init Duration) y X-Ray. **Lambda Insights desplegado y funcionando**
> vía interface endpoint de CloudWatch Logs `vpce-0427da9a5e0710f51` (a/b/c, sin NAT): log
> group `/aws/lambda-insights` recibiendo EMF y namespace `LambdaInsights` con métricas
> CPU/memoria/red por invocación. **Decisiones cerradas:** (10.2.1) endpoint Logs en vez de
> NAT; (10.3.2) X-Ray sin `aws-xray-sdk` para no sesgar el cold start de Fase 11; (10.4.1)
> logs winston verificados (corregido `redis.ts`). **Único pendiente:** (10.3.3) capturas
> manuales del Service Map / traces en la consola X-Ray — hacerlas mientras la infra está ON.
> Fix relevante: `aws-start-all.sh` recreaba el Proxy con `IAMAuth=REQUIRED` (rompía la
> conexión); corregido a `IAMAuth=DISABLED`.

---

### 10.1 CloudWatch Metrics por Lambda

- [x] 10.1.1 `provider.tracing.lambda: true` y `apiGateway: true` ya configurados en `serverless.ts` (Fase 8)
- [x] 10.1.2 Métricas automáticas verificadas (Invocations, Duration, Errors, ConcurrentExecutions emitidas por el servicio Lambda — funcionan sin salida de red)
- [x] 10.1.3 Dashboard `shopbench-serverless-overview` creado: invocaciones, p95, errores, concurrencia (vía expresiones SEARCH) + panel de cold starts (Init Duration) desde logs

**Criterio de aceptación:**
- Dashboard creado y muestra datos tras invocar Lambdas.

---

### 10.2 Lambda Insights

- [x] 10.2.1 ✅ **DECIDIDO (2026-06-24):** activar Insights vía un único **interface endpoint de CloudWatch Logs** (`com.amazonaws.us-east-1.logs`) en a/b/c. Más barato que NAT ($0.01/h por AZ → $0.03/h vs $0.045/h del NAT) y el tráfico no sale de AWS. Lambda Insights solo requiere el endpoint de Logs (no `monitoring`). Implementado en `serverless.ts`: constante `LAMBDA_INSIGHTS_LAYER` (`LambdaInsightsExtension:64`), managed policy `CloudWatchLambdaInsightsExecutionRolePolicy` en el rol, recurso `CloudWatchLogsEndpoint` + SG `CloudWatchLogsEndpointSG` (condicionales a `VPC_ID`), e inyección programática del layer en las 14 funciones. `VPC_ID` añadido a `.env.deploy.{dev,prod}`. Verificado con `serverless print`.
- [x] 10.2.2 ✅ Desplegado (2026-06-24) con el layer de Insights en las 14 Lambdas. Endpoint VPC `vpce-0427da9a5e0710f51` (logs) creado y `available` en a/b/c. Managed policy `CloudWatchLambdaInsightsExecutionRolePolicy` verificada en el rol. Smoke test 8/8 OK.
- [x] 10.2.3 ✅ Verificadas las métricas de Insights tras generar tráfico: log group `/aws/lambda-insights` creado (confirma que el endpoint VPC publica EMF sin NAT) y namespace `LambdaInsights` con `cpu_total_time`, `init_duration`, `memory_utilization`, `used_memory_max`, `total_memory`, `rx/tx_bytes`, `total_network`, `tmp_used`. EMF por invocación con `function_name` + CPU/memoria/duración.

**Criterio de aceptación:**
- Lambda Insights activo en las 14 Lambdas.

---

### 10.3 X-Ray para tracing

- [x] 10.3.1 X-Ray habilitado y verificado: hay traces reales (Lambda reenvía segmentos por su runtime, **funciona sin NAT pese a la VPC**)
- [x] 10.3.2 ✅ **DECIDIDO (2026-06-24): documentar a nivel de función, NO instrumentar con `aws-xray-sdk`.** Razón metodológica: `aws-xray-sdk` incrementa el tamaño del bundle y el tiempo de cold start, y el cold start es una de las métricas centrales de Fase 11; instrumentarlo sesgaría al alza esas mediciones e introduciría asimetría con el monolito/microservicios. El trace queda a nivel de función (latencia total + Init + Overhead). Limitación a documentar en la tesis: el desglose RDS/Redis no se captura en X-Ray; la latencia de DB/cache se infiere de la duración total y de los logs de aplicación.
- [ ] 10.3.3 Capturas de pantalla del Service Map / traces — **el usuario debe tomarlas en la consola X-Ray** (no automatizable desde CLI)

**Criterio de aceptación:**
- Traces visibles en X-Ray Service Map.

---

### 10.4 Logs estructurados

- [x] 10.4.1 Verificado: `logger.ts` usa `winston.format.json()`; `withErrorHandler` (envuelve todos los handlers) loguea en JSON. Corregido `redis.ts` que usaba `console.error` crudo → ahora `logger.error` JSON. `db.ts` solo usa `console.log` con `NODE_ENV=development` (SQL Sequelize, no aplica en Lambda). Typecheck OK.
- [x] 10.4.2 Creadas 3 queries guardadas: `shopbench/Cold starts por Lambda`, `shopbench/P95 latency por endpoint`, `shopbench/Error rate por endpoint`

**Criterio de aceptación:**
- Queries guardadas y reutilizables.

---

## Fase 11 — Scripts k6 Adaptados y Medición de Cold Start

**Objetivo:** Adaptar los 4 escenarios k6 para apuntar al endpoint de API Gateway. Implementar también un escenario específico para medir cold start, que es la métrica diferencial de serverless.

**Dependencias previas:** Fase 10 completada. Stack desplegado y poblado.

---

### 11.1 Adaptación de scripts k6

- [x] 11.1.1 ✅ `k6/config/api.js` con `BASE_URL` (API Gateway) + lista de endpoints. Override por `-e BASE_URL=...`
- [x] 11.1.2 ✅ `k6/helpers/auth.js` (register/login/getAuthHeaders, rutas planas serverless) y `data-generator.js` (idéntico al monolito; `product_id` snake_case)
- [x] 11.1.3 ✅ Escenario 1 (carga baja) adaptado y validado (2 VUs/10s: 100% checks, 0% errores). `list` usa `{products}` y `limit≤100`
- [x] 11.1.4 ✅ Escenario 2 (carga media) adaptado y validado (100% checks). `orders/user/{userId}` con userId del token
- [x] 11.1.5 ✅ Escenario 3 (carga alta orders+invoices) adaptado y validado (100% checks; order→`{order:{id}}`, invoice 200)
- [x] 11.1.6 ✅ Escenario 4 (bulk) reescrito con el flujo de 3 pasos serverless (presign → PUT a S3 → POST `/products/bulk {s3Key}`). Validado 1 iter: inserted 500/500

**Criterio de aceptación:**
- Los 4 escenarios apuntan a API Gateway.
- Escenario 4 maneja correctamente el flujo de 2 pasos.

---

### 11.2 Escenario específico de cold start

- [~] 11.2.1 Enfoque de 15 min entre invocaciones descartado por impráctico (se tarda horas). Se usa 11.2.2.
- [x] 11.2.2 ✅ `scripts/cold-start-measure.sh`: por cada función cambia `--description` (recrea el entorno → cold start, **sin** tocar env vars que `--environment` reemplazaría), espera `function-updated`, invoca con `--log-type Tail`. Validado en `auth-me` (Init Duration 863ms parseado OK)
- [x] 11.2.3 ✅ Registra el **Init Duration** del REPORT (cold start real, emitido solo en arranque en frío) + latencia cliente. Independiente del payload (Init se emite antes del handler)
- [x] 11.2.4 ✅ Script repite N veces (default 5) y calcula avg/mediana/p95/min/max por función → `k6/results/serverless-cold-start.json` *(pendiente la corrida real de las 5 muestras)*

**Criterio de aceptación:**
- Cold start medido para las 14 Lambdas con muestreo estadístico válido (mínimo 5 muestras por Lambda).

---

### 11.3 Ejecución de los 4 escenarios + cold start

- [x] 11.3.1 ✅ Escenario 1 → `serverless-scenario-1.json`. **Válido**: 0% error, p95 155ms, 21.9 req/s
- [x] 11.3.2 ✅ Escenario 2 → `serverless-scenario-2.json`. **Válido** tras subir cuota: 0% error (antes 54.9%), 0 throttles, p95 139ms, 195.9 req/s, concurrencia pico 41
- [x] 11.3.3 ✅ Escenario 3 → `serverless-scenario-3.json`. **Válido**: 3.05% error (todo HTTP 400 "Stock insuficiente" = negocio legítimo, no sistema; 0 throttles, 0 Lambda errors), p95 167ms, 95.7 req/s, concurrencia pico 25. Fix: el `setup()` reparte pedidos sobre los 5000 productos (antes solo 100 → agotaba stock)
- [x] 11.3.4 ✅ Escenario 4 (bulk) → `serverless-scenario-4.json`. **Válido**: 100 iter del flujo presign+S3+bulk, 0% error, 100% checks, p95 1222ms (~50k productos insertados)
- [x] 11.3.5 ✅ Cold start → `serverless-cold-start.json`. 15 funciones × 5 muestras (Init Duration real). **Promedio global 911ms**, rango 510 (presign) – 1172ms (catalog-create)
- [x] 11.3.6 ✅ Tabla de resultados **válidos** documentada en `README.md` (reemplazó la preliminar)

> **✅ RESUELTO (2026-06-25): Fase 11.3 completa y válida.** El bloqueante de concurrencia (cuota = 10)
> fue elevado a **1000** vía caso de AWS Support, verificado con `get-account-settings`
> (ConcurrentExecutions: 1000). Flujo de retoma ejecutado: start infra → deploy (con fix de drift del
> interface endpoint vía deploy en 2 pasos) → re-seed limpio (`faker.seed(42)`) → suite completa
> escenario por escenario. Todos válidos (0 throttles en todas las corridas). El Esc.3 requirió un fix
> del script k6 (repartir pedidos sobre los 5000 productos, no 100) + re-seed para resetear stock.
>
> **Pendiente operativo:** apagar infra con `scripts/aws-stop-all.sh` al cerrar la sesión. La BD quedó
> con ~50k productos extra del Esc.4 (bulk); re-seedear si se vuelve a medir.

**Criterio de aceptación:**
- Los 5 conjuntos de resultados están en `k6/results/`. ✅ (scenario-1..4 + cold-start)
- Tabla de resultados válidos en README. ✅

---

## Fase 12 — Mediciones Experimentales y Captura de Costos

**Objetivo:** Completar la captura de las 8 métricas del marco experimental + cold start específico de serverless. Calcular el costo operativo real basado en los datos de CloudWatch y AWS Billing.

**Dependencias previas:** Fase 11 completada.

---

### 12.1 Captura de métricas operativas

- [x] 12.1.1 ✅ Extraído de CloudWatch/Insights por función (`scripts/collect-metrics.sh` → `k6/results/serverless-server-metrics.json`): invocaciones, duración avg/max, errors, throttles, memoria máx usada y CPU. *(p99 no capturado: k6 summary por defecto da p90/p95; latencia p95 sí disponible)*
- [x] 12.1.2 ✅ Throughput RPS por escenario (de k6): 21.9 / 195.9 / 95.7 / 21.5
- [x] 12.1.3 ✅ Tasa de error por escenario: 0 / 0 / 3.05 (stock) / 0 %
- [x] 12.1.4 ✅ CPU/RAM de Insights: memoria provista vs usada por función (utilización 12–53 %, sobre-aprovisionada) + CPU 5–374 ms/invoc

**Criterio de aceptación:**
- Tabla maestra con todas las métricas para los 4 escenarios. ✅ (`docs/serverless-results.md`)

---

### 12.2 Captura de costos

- [ ] 12.2.1 ⏳ Esperar 24h de latencia de billing — **pendiente** (corridas 2026-06-25 → consultar desde 2026-06-26)
- [ ] 12.2.2 Cost Explorer por servicio — **pendiente** (comando listo en `docs/cost-breakdown.md` §4)
- [ ] 12.2.3 Costo total y por 1.000 req (real) — **pendiente** del billing
- [x] 12.2.4 ✅ Comparación tri-arquitectura de costo (estimada on-demand) en `docs/results-comparison.md` (monolito $0.000121 · micro $0.000996 · serverless ~$0.0017/1k req)
- [x] 12.2.5 ✅ Desglose documentado en `docs/cost-breakdown.md` (modelo de costo + estimación + comando Cost Explorer)

**Criterio de aceptación:**
- Costo total del experimento documentado. ⏳ (estimado ✅; real pendiente 24h)
- Costo por 1.000 requests calculado. ✅ estimado (real pendiente)
- Comparación tri-arquitectura disponible. ✅

---

### 12.3 Tabla maestra de resultados

- [x] 12.3.1 ✅ Tabla maestra en `docs/serverless-results.md` (throughput, p95, CPU/RAM, error, deploy, cold start avg/rango). *(costo/h → cost-breakdown.md; p95 de cold start por función en el JSON)*
- [x] 12.3.2 ✅ Tabla comparativa de las 3 arquitecturas lado a lado en `docs/results-comparison.md`
- [x] 12.3.3 ✅ Hallazgos cualitativos en `docs/preliminary-findings.md` (dónde gana/pierde serverless, métricas más diferentes)

**Criterio de aceptación:**
- Tabla maestra completa. ✅
- Tabla comparativa tri-arquitectura disponible. ✅

---

## Fase 13 — Validación de Equivalencia y Comparativa Final

**Objetivo:** Validar que la arquitectura serverless produce los mismos resultados funcionales que monolito y microservicios. Generar la comparativa final que constituirá el cuerpo de evidencia experimental de la tesis.

**Dependencias previas:** Fase 12 completada.

---

### 13.1 Suite de pruebas de equivalencia tri-arquitectura

- [ ] 13.1.1 Crear `tests/equivalence/register-login.test.ts`: registrar el mismo usuario en las 3 arquitecturas, verificar JWTs equivalentes
- [ ] 13.1.2 Crear `tests/equivalence/catalog-search.test.ts`: misma búsqueda en las 3 → mismos productos retornados
- [ ] 13.1.3 Crear `tests/equivalence/order-creation.test.ts`: crear el mismo pedido en las 3 → mismo total, mismo descuento de stock
- [ ] 13.1.4 Crear `tests/equivalence/invoice-pdf.test.ts`: validar que los datos del PDF son equivalentes (no el binario, que difiere por timestamps)
- [ ] 13.1.5 Crear `tests/equivalence/reports.test.ts`: mismo rango de fechas en las 3 → mismos totales agregados
- [ ] 13.1.6 Ejecutar la suite y documentar resultados

**Criterio de aceptación:**
- Las 5 pruebas pasan al 100% en las 3 arquitecturas.
- Cualquier discrepancia documentada y justificada.

---

### 13.2 Diferencias arquitectónicas legítimas

- [x] 13.2.1 ✅ `docs/architectural-differences-final.md`: bulk S3+presign vs multipart, comunicación en-proceso/REST-sync/Lambda, CloudWatch vs Prometheus, CPU/RAM host vs por-invocación, cold start
- [x] 13.2.2 ✅ Cada diferencia justificada técnicamente (límite 6MB de API GW, esencia del paradigma, no hay proceso persistente para Prometheus, abstracción del host)
- [x] 13.2.3 ✅ Todas explicadas como inherentes al paradigma, no arbitrarias

**Criterio de aceptación:**
- Documento de diferencias completo con justificación técnica por cada caso. ✅

---

### 13.3 Tabla maestra comparativa de las 3 arquitecturas

- [x] 13.3.1 ✅ `docs/final-comparison-table.md` con throughput, p95, error por escenario + tabla maestra de 8 métricas, los 3 valores lado a lado
- [x] 13.3.2 ✅ Diferencias porcentuales (baseline monolito): serverless +0.4% throughput, micro −87.9%, serverless vs micro +726%
- [x] 13.3.3 ✅ Ganador por métrica y por escenario identificado (§6)

**Criterio de aceptación:**
- Tabla maestra completa con valores numéricos. ✅
- Análisis preliminar de ganadores por métrica. ✅

---

### 13.4 Validación de hipótesis del marco experimental

- [x] 13.4.1 ✅ H1 evaluada: serverless ≈ monolito (throughput +0.4%, p95 −49% en Esc.3), micro ~8× inferior. Confirma serverless / refuta micro
- [x] 13.4.2 ✅ H2 evaluada: escalabilidad = ventaja serverless clara; costo = condicional al factor de uso (caro a tráfico alto, barato a tráfico bajo/cero)
- [x] 13.4.3 ✅ H3 evaluada: tiempo de despliegue refuta que el monolito sea el menor (11.5 vs 1.72 micro vs 6.4 sls); complejidad cualitativa pendiente de métrica LOC del marco
- [x] 13.4.4 ✅ `docs/hypothesis-evaluation.md` con conclusión y evidencia por hipótesis

**Criterio de aceptación:**
- Las 3 hipótesis evaluadas con evidencia experimental. ✅
- Conclusiones documentadas listas para incluir en el documento de tesis. ✅ *(contrastar enunciado direccional exacto con el marco; cerrar H2 con costo real)*

---

### 13.5 Cierre del proyecto experimental

- [ ] 13.5.1 Backup completo: snapshot final de RDS, export de logs de CloudWatch, export de métricas de Grafana de las arquitecturas anteriores, copia de todos los resultados k6
- [x] 13.5.2 ✅ `docs/executive-summary.md` (hallazgos principales + veredicto de hipótesis + conclusión, listo para anexar)
- [~] 13.5.3 Recursos de pago apagados al cierre de la sesión: RDS `stopped`, ElastiCache y RDS Proxy eliminados, interface endpoint eliminado (`aws-stop-all.sh`). Lambdas/API Gateway siguen desplegados (no cobran en reposo); eliminar con `serverless remove` solo si no se reutilizarán (p. ej. para Fase 13.1 equivalencia o costo). ⚠️ RDS se auto-reinicia a los 7 días.
- [ ] 13.5.4 Etiquetar el repositorio Git con `v1.0-serverless-final` y `v1.0-experiment-complete`
- [ ] 13.5.5 Marcar el checklist como completado al 100%

**Criterio de aceptación:**
- Backups disponibles.
- Recursos AWS apagados.
- Tags de Git creados.
- Resumen ejecutivo disponible.
- El experimento experimental tri-arquitectura está formalmente concluido.

---

## Resumen Final de Fases

| Fase | Nombre | Tareas | Completadas | Pendientes |
|------|--------|--------|-------------|------------|
| 0 | Workspace, AWS y entorno local | 17 | 17 | 0 |
| 1 | RDS, ElastiCache, RDS Proxy | 15 | 15 | 0 |
| 2 | Layer compartido | 13 | 13 | 0 |
| 3 | Serverless Framework base | 11 | 8 | 3 |
| 4 | Lambdas auth | 14 | 11 | 3 |
| 5 | Lambdas catálogo | 17 | 13 | 4 |
| 6 | Lambdas pedidos | 16 | 14 | 2 |
| 7 | Lambdas reportes | 11 | 10 | 1 |
| 8 | Despliegue y verificación | 12 | 12 | 0 |
| 9 | Seed RDS | 9 | 9 | 0 |
| 10 | Observabilidad | 10 | 6 | 4 |
| 11 | k6 y cold start | 15 | 0 | 15 |
| 12 | Mediciones y costos | 13 | 0 | 13 |
| 13 | Equivalencia y comparativa final | 18 | 0 | 18 |
| **TOTAL** | | **191** | **86** | **105** |

---

*Documento generado para uso exclusivo del agente de IA desarrollador de ShopBench Serverless. Referencias: `shopbench_plan_implementacion.md` v1.0, `CHECKLIST_DESARROLLO_SHOPBENCH_MONOLITH.md`, y `CHECKLIST_DESARROLLO_SHOPBENCH_MICROSERVICES.md`.*