# Plan de Implementación ShopBench: E-Commerce Experimental para Comparación de Arquitecturas de Software

**Título abreviado:** SHOPBENCH — PLAN DE IMPLEMENTACIÓN

**Tipo de documento:** Guía técnica operativa para agente de IA desarrollador

**Versión:** 1.0

**Fecha:** 2025

**Uso previsto:** Documento guía para el agente encargado de desarrollar el caso de estudio experimental de tesis. Debe leerse íntegramente antes de iniciar cualquier tarea de desarrollo.

---

*Nota del autor.* Este documento forma parte del marco metodológico experimental de una tesis de posgrado que compara tres arquitecturas de software —monolítica, microservicios y serverless— bajo condiciones de carga controladas. Las especificaciones aquí descritas están alineadas con el marco experimental previamente definido (ShopBench, tienda de productos electrónicos) y con las hipótesis H1, H2 y H3 declaradas en dicho marco.

---

## Tabla de Contenidos

1. [Estrategia de Implementación](#1-estrategia-de-implementación)
2. [Plan de Implementación: Arquitectura Monolítica](#2-plan-de-implementación-arquitectura-monolítica)
   - 2.1 [Requerimientos Técnicos](#21-requerimientos-técnicos)
   - 2.2 [Contenedorización con Docker](#22-contenedorización-con-docker)
   - 2.3 [Orden de Desarrollo de Módulos](#23-orden-de-desarrollo-de-módulos)
3. [Arquitectura Física del Proyecto](#3-arquitectura-física-del-proyecto)
4. [Alcance Mínimo Experimental](#4-alcance-mínimo-experimental)
5. [Datos para Pruebas](#5-datos-para-pruebas)
6. [Referencias](#6-referencias)

---

## 1. Estrategia de Implementación

### 1.1 Orden Recomendado de Desarrollo

Se establece el siguiente orden para el desarrollo de las tres arquitecturas:

| Prioridad | Arquitectura    | Fase      |
|-----------|-----------------|-----------|
| 1         | Monolítica      | Semanas 1–3 |
| 2         | Microservicios  | Semanas 4–7 |
| 3         | Serverless      | Semanas 8–10 |

### 1.2 Justificación Técnica del Orden

#### 1.2.1 Monolítica como Punto de Partida

La arquitectura monolítica se desarrolla primero por las siguientes razones técnicas:

**a. Establecimiento de la línea base experimental.** Las hipótesis H1 y H2 requieren un punto de referencia contra el cual comparar microservicios y serverless. El monolito provee esa línea base para métricas de throughput, latencia y costo operativo (Newman, 2021).

**b. Consolidación de la lógica de negocio.** Todos los módulos (autenticación, catálogo, pedidos, reportes) se implementan una sola vez en un entorno cohesionado. Esta implementación se reutiliza como fuente de verdad funcional para las arquitecturas subsiguientes.

**c. Menor complejidad operacional inicial.** El monolito requiere un único contenedor de aplicación, una base de datos PostgreSQL y una instancia de Redis. Esto permite validar la lógica de los 14 endpoints de la API sin variables de comunicación distribuida.

**d. Verificación directa de H3.** La hipótesis H3 postula que el monolito tiene menor complejidad de implementación inicial. Desarrollarlo primero permite registrar con precisión las métricas de tiempo de despliegue y líneas de configuración, antes de que el equipo gane experiencia adicional que podría sesgar la comparación.

**e. Aislamiento de errores.** Depurar en un monolito es significativamente más simple. Cualquier defecto en la lógica de negocio se resuelve antes de distribuirla en servicios o funciones independientes (Richardson, 2018).

#### 1.2.2 Microservicios como Segunda Arquitectura

Los microservicios se construyen a partir de la descomposición funcional del monolito ya validado. Cada módulo del monolito (auth, catalog, orders, reports) se convierte en un servicio independiente. Esta secuencia garantiza equivalencia funcional y minimiza la reescritura de lógica de negocio.

#### 1.2.3 Serverless como Arquitectura Final

La arquitectura serverless se implementa última porque:

- Requiere adaptación de cada endpoint a una función Lambda independiente, tarea que es más clara una vez definidos y validados todos los endpoints en el monolito.
- Introduce la variable de *cold start* (presente solo en serverless), cuya medición es más significativa cuando ya existe un baseline de latencia de las otras dos arquitecturas.
- AWS Lambda con API Gateway implica configuración de IAM, VPC, y dependencias de empaquetado que se resuelven más eficientemente al final del ciclo de desarrollo.

---

## 2. Plan de Implementación: Arquitectura Monolítica

*Nota.* Este plan es el entregable prioritario. Las secciones 2.1 a 2.3 cubren exclusivamente la arquitectura monolítica. Los planes de microservicios y serverless se generan como documentos independientes una vez validada esta arquitectura.

### 2.1 Requerimientos Técnicos

#### 2.1.1 Lenguaje y Framework

| Componente | Tecnología | Versión recomendada | Justificación |
|------------|------------|---------------------|---------------|
| Runtime | Node.js | 20 LTS | Soporte activo hasta 2026, compatible con AWS Lambda |
| Framework web | Express | 4.18.x | Minimal overhead, amplio soporte de middlewares |
| Lenguaje | JavaScript / TypeScript | TypeScript 5.x | Tipado estático reduce errores de integración |
| ORM | Sequelize | 6.x | Compatible con PostgreSQL, soporte de transacciones ACID |
| Validación | Joi o Zod | Última estable | Validación de payloads en cada endpoint |
| Hashing | bcrypt | 5.x | Requerido por el módulo `/auth/register` (carga CPU controlada) |
| JWT | jsonwebtoken | 9.x | Autenticación stateless para `/auth/login` y `/auth/me` |
| Generación PDF | PDFKit o pdf-lib | Última estable | Requerido por `POST /orders/invoice` |
| Logger | Winston | 3.x | Logs estructurados en JSON, compatibles con Prometheus |

#### 2.1.2 Base de Datos

| Componente | Tecnología | Versión | Parámetros relevantes |
|------------|------------|---------|----------------------|
| Base de datos relacional | PostgreSQL | 16 | `max_connections=200`, `shared_buffers=256MB` |
| Cache | Redis | 7.2 | Modo standalone, TTL configurable por endpoint |
| Migraciones | node-pg-migrate o Sequelize CLI | — | Control de versiones del esquema |

**Tablas requeridas:**

```sql
-- Esquema mínimo experimental
users           (id, email, password_hash, role, created_at)
products        (id, name, description, price, category, stock, created_at)
orders          (id, user_id, total, status, created_at)
order_items     (id, order_id, product_id, quantity, unit_price)
reports_cache   (id, report_type, payload_json, generated_at)
```

**Volumen de datos de seed:**

- 1,000 usuarios
- 5,000 productos
- 10,000 órdenes
- ~25,000 ítems de órdenes (promedio de 2.5 ítems por orden)

#### 2.1.3 Herramientas de Pruebas de Carga

| Herramienta | Uso | Configuración mínima |
|-------------|-----|---------------------|
| k6 | Generador de carga principal | Scripts JS por escenario (4 escenarios formalizados) |
| k6 Web Dashboard | Visualización en tiempo real | Habilitado con `K6_WEB_DASHBOARD=true` |

*Parámetros de los 4 escenarios de prueba:*

- **Escenario 1 (baja):** 10 VUs, 2 min, ramp-up 30 s, ~30 RPS
- **Escenario 2 (media):** 100 VUs, 5 min, ramp-up 1 min, ~200 RPS
- **Escenario 3 (alta):** 200 VUs, 5 min, ramp-up 2 min, ~150 RPS
- **Escenario 4 (masiva):** 10 workers, 100 archivos CSV × 500 productos

#### 2.1.4 Herramientas de Monitoreo

| Herramienta | Rol | Puerto |
|-------------|-----|--------|
| Prometheus | Recolección de métricas (CPU, RAM, latencia) | 9090 |
| Grafana | Dashboards visuales en tiempo real | 3000 |
| `prom-client` (npm) | Exposición de métricas desde Node.js | `/metrics` endpoint |
| `node-exporter` | Métricas de sistema operativo (CPU, RAM host) | 9100 |
| `postgres-exporter` | Métricas de PostgreSQL | 9187 |
| `redis-exporter` | Métricas de Redis | 9121 |

#### 2.1.5 Servicios Cloud

| Servicio | Uso | Región |
|----------|-----|--------|
| AWS EC2 (t3.medium mínimo) | Despliegue del monolito en nube | us-east-1 |
| AWS RDS PostgreSQL | Base de datos managed (opcional para cloud run) | us-east-1 |
| AWS ElastiCache Redis | Cache managed (opcional para cloud run) | us-east-1 |
| AWS CloudWatch | Registro de métricas de costos y uso de recursos | us-east-1 |

*Nota.* Para pruebas locales, todos los servicios cloud se reemplazan con contenedores Docker. El despliegue en AWS se realiza únicamente para las mediciones de costo operativo y tiempo de despliegue en nube.

#### 2.1.6 Dependencias Completas (package.json)

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "sequelize": "^6.35.2",
    "pg": "^8.11.3",
    "pg-hstore": "^2.3.4",
    "redis": "^4.6.10",
    "bcrypt": "^5.1.1",
    "jsonwebtoken": "^9.0.2",
    "joi": "^17.11.0",
    "pdfkit": "^0.14.0",
    "winston": "^3.11.0",
    "prom-client": "^15.1.0",
    "csv-parser": "^3.0.0",
    "multer": "^1.4.5-lts.1",
    "dotenv": "^16.3.1",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "express-rate-limit": "^7.1.5"
  },
  "devDependencies": {
    "typescript": "^5.3.2",
    "@types/node": "^20.10.0",
    "@types/express": "^4.17.21",
    "@types/bcrypt": "^5.0.2",
    "@types/jsonwebtoken": "^9.0.5",
    "ts-node": "^10.9.2",
    "nodemon": "^3.0.2",
    "jest": "^29.7.0",
    "@types/jest": "^29.5.11",
    "supertest": "^6.3.3"
  }
}
```

#### 2.1.7 Variables de Entorno (.env)

```env
# Aplicación
NODE_ENV=development
PORT=3000
API_VERSION=v1

# Base de datos
DB_HOST=localhost
DB_PORT=5432
DB_NAME=shopbench
DB_USER=shopbench_user
DB_PASSWORD=shopbench_pass
DB_POOL_MIN=2
DB_POOL_MAX=20

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_TTL_PRODUCTS=300
REDIS_TTL_REPORTS=600

# JWT
JWT_SECRET=your_secret_key_min_32_chars
JWT_EXPIRES_IN=1h

# bcrypt
BCRYPT_ROUNDS=10

# Prometheus
METRICS_ENABLED=true
METRICS_PORT=9091

# Logging
LOG_LEVEL=info
LOG_FORMAT=json

# AWS (solo para despliegue cloud)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
```

#### 2.1.8 Requisitos de Hardware

**Entorno local de desarrollo:**

| Recurso | Mínimo | Recomendado |
|---------|--------|-------------|
| CPU | 4 núcleos | 8 núcleos |
| RAM | 8 GB | 16 GB |
| Disco | 20 GB SSD | 50 GB SSD |
| Sistema operativo | Ubuntu 22.04 LTS / macOS 13+ / Windows 11 + WSL2 | Ubuntu 22.04 LTS |

**Entorno cloud (AWS) para pruebas de carga:**

| Instancia | vCPU | RAM | Uso |
|-----------|------|-----|-----|
| t3.medium | 2 | 4 GB | Desarrollo y pruebas escalas bajas |
| t3.large | 2 | 8 GB | Escenarios 1 y 2 |
| t3.xlarge | 4 | 16 GB | Escenarios 3 y 4 |

---

### 2.2 Contenedorización con Docker

#### 2.2.1 Viabilidad

Docker es **plenamente viable y obligatorio** para el monolito. La contenedorización garantiza:

- Reproducibilidad del entorno entre ejecuciones de prueba.
- Aislamiento entre los stacks de las tres arquitecturas.
- Equivalencia de condiciones al comparar resultados entre arquitecturas.
- Despliegue simplificado en AWS EC2 mediante `docker compose up`.

#### 2.2.2 Estructura de Contenedores

El stack del monolito requiere **6 contenedores**:

| Contenedor | Imagen base | Puerto externo | Puerto interno | Responsabilidad |
|------------|-------------|----------------|----------------|-----------------|
| `shopbench-app` | `node:20-alpine` | 3000 | 3000 | API REST monolítica (todos los módulos) |
| `shopbench-postgres` | `postgres:16-alpine` | 5432 | 5432 | Base de datos relacional principal |
| `shopbench-redis` | `redis:7.2-alpine` | 6379 | 6379 | Cache de productos y reportes |
| `shopbench-prometheus` | `prom/prometheus:latest` | 9090 | 9090 | Scraping y almacenamiento de métricas |
| `shopbench-grafana` | `grafana/grafana:latest` | 3001 | 3000 | Dashboards de monitoreo |
| `shopbench-node-exporter` | `prom/node-exporter:latest` | 9100 | 9100 | Métricas de CPU y RAM del host |

#### 2.2.3 Dockerfile de la Aplicación

```dockerfile
# Dockerfile — shopbench monolito
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

# ──────────────────────────────────────
FROM node:20-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Prometheus metrics port
EXPOSE 3000 9091

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "dist/server.js"]
```

#### 2.2.4 Docker Compose Completo

```yaml
# docker-compose.yml — ShopBench Monolito
version: "3.9"

networks:
  shopbench-net:
    driver: bridge

volumes:
  postgres_data:
  redis_data:
  prometheus_data:
  grafana_data:

services:

  # ── Aplicación principal ──────────────────────────────────
  app:
    container_name: shopbench-app
    build:
      context: .
      dockerfile: Dockerfile
    restart: unless-stopped
    ports:
      - "3000:3000"
      - "9091:9091"
    env_file: .env
    environment:
      DB_HOST: postgres
      REDIS_HOST: redis
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - shopbench-net
    volumes:
      - ./logs:/app/logs
    deploy:
      resources:
        limits:
          cpus: "2"
          memory: 2G

  # ── PostgreSQL ────────────────────────────────────────────
  postgres:
    container_name: shopbench-postgres
    image: postgres:16-alpine
    restart: unless-stopped
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: shopbench
      POSTGRES_USER: shopbench_user
      POSTGRES_PASSWORD: shopbench_pass
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./infra/sql/init.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U shopbench_user -d shopbench"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - shopbench-net
    command: >
      postgres
        -c max_connections=200
        -c shared_buffers=256MB
        -c log_statement=all

  # ── Redis ─────────────────────────────────────────────────
  redis:
    container_name: shopbench-redis
    image: redis:7.2-alpine
    restart: unless-stopped
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - shopbench-net
    command: redis-server --save 60 1 --loglevel warning

  # ── Prometheus ────────────────────────────────────────────
  prometheus:
    container_name: shopbench-prometheus
    image: prom/prometheus:latest
    restart: unless-stopped
    ports:
      - "9090:9090"
    volumes:
      - prometheus_data:/prometheus
      - ./infra/monitoring/prometheus.yml:/etc/prometheus/prometheus.yml:ro
    command:
      - "--config.file=/etc/prometheus/prometheus.yml"
      - "--storage.tsdb.retention.time=7d"
    networks:
      - shopbench-net

  # ── Grafana ───────────────────────────────────────────────
  grafana:
    container_name: shopbench-grafana
    image: grafana/grafana:latest
    restart: unless-stopped
    ports:
      - "3001:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
      GF_USERS_ALLOW_SIGN_UP: "false"
    volumes:
      - grafana_data:/var/lib/grafana
      - ./infra/monitoring/grafana/dashboards:/etc/grafana/provisioning/dashboards
      - ./infra/monitoring/grafana/datasources:/etc/grafana/provisioning/datasources
    depends_on:
      - prometheus
    networks:
      - shopbench-net

  # ── Node Exporter (métricas de host) ─────────────────────
  node-exporter:
    container_name: shopbench-node-exporter
    image: prom/node-exporter:latest
    restart: unless-stopped
    ports:
      - "9100:9100"
    volumes:
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /:/rootfs:ro
    command:
      - "--path.procfs=/host/proc"
      - "--path.rootfs=/rootfs"
      - "--path.sysfs=/host/sys"
      - "--collector.filesystem.mount-points-exclude=^/(sys|proc|dev|host|etc)($$|/)"
    networks:
      - shopbench-net
```

#### 2.2.5 Configuración de Prometheus

```yaml
# infra/monitoring/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: "shopbench-app"
    static_configs:
      - targets: ["app:9091"]
    metrics_path: /metrics

  - job_name: "node-exporter"
    static_configs:
      - targets: ["node-exporter:9100"]

  - job_name: "postgres"
    static_configs:
      - targets: ["postgres-exporter:9187"]

  - job_name: "redis"
    static_configs:
      - targets: ["redis-exporter:9121"]
```

---

### 2.3 Orden de Desarrollo de Módulos

#### 2.3.1 Secuencia Recomendada

| Orden | Módulo | Endpoints cubiertos | Duración estimada |
|-------|--------|---------------------|-------------------|
| 1 | Infraestructura base | — | Día 1 |
| 2 | Autenticación | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Días 2–3 |
| 3 | Catálogo de productos | `GET /products`, `GET /products/:id`, `GET /products/search`, `POST /products`, `POST /products/bulk` | Días 4–6 |
| 4 | Gestión de pedidos | `POST /orders`, `GET /orders/:id`, `GET /orders/user/:userId` | Días 7–9 |
| 5 | Facturación | `POST /orders/invoice` | Día 10 |
| 6 | Reportes | `GET /reports/sales`, `GET /reports/top-products` | Días 11–12 |
| 7 | Integración de pruebas k6 | Scripts de los 4 escenarios | Días 13–14 |

#### 2.3.2 Justificación del Orden

**Paso 1 — Infraestructura base.** Antes de escribir una sola línea de código de negocio, se configura el proyecto: estructura de directorios, Docker Compose funcional, conexión a PostgreSQL y Redis verificada, middleware global (CORS, Helmet, rate limit, logger), y endpoint de salud `GET /health`. Sin esta base, no existe entorno de desarrollo estable.

**Paso 2 — Autenticación.** Es el módulo del que dependen todos los demás. El token JWT que emite `/auth/login` es requerido por los endpoints protegidos de catálogo, pedidos y reportes. La verificación de bcrypt en `/auth/register` introduce carga controlada en CPU, lo que permite calibrar el ambiente de pruebas antes de agregar más complejidad.

**Paso 3 — Catálogo de productos.** Es el módulo con mayor tráfico proyectado en los escenarios de prueba (Escenarios 1, 2 y 4). Se implementa antes que pedidos porque los pedidos referencian productos (clave foránea). El endpoint `POST /products/bulk` (carga masiva de CSV) cubre el Escenario 4 y requiere manejo de streams para no saturar memoria.

**Paso 4 — Gestión de pedidos.** Depende de usuarios (autenticación) y productos (catálogo). Es el módulo más crítico para la integridad transaccional: `POST /orders` debe ejecutarse dentro de una transacción ACID con rollback automático si algún ítem no tiene stock. Este módulo es el punto central del Escenario 3.

**Paso 5 — Facturación.** `POST /orders/invoice` es una operación compuesta: recupera un pedido existente y genera un PDF. Se construye después de pedidos porque depende de que estos existan en la base de datos. Introduce carga de I/O y CPU adicional, relevante para el Escenario 3.

**Paso 6 — Reportes.** Son queries de agregación pesadas sobre las tablas ya pobladas. Se construyen al final porque dependen de un volumen de datos significativo para ser representativas. Los reportes validan la eficiencia de recursos en carga sostenida (H1 y H2).

**Paso 7 — Scripts k6.** Los scripts de prueba se codifican como último paso para reflejar el comportamiento real de los flujos ya implementados. Cada script sigue exactamente los flujos definidos en el marco experimental.

---

## 3. Arquitectura Física del Proyecto

### 3.1 Estructura de Directorios (árbol completo)

```
shopbench-monolith/
│
├── .env                          # Variables de entorno (no versionar)
├── .env.example                  # Plantilla de variables
├── .gitignore
├── docker-compose.yml            # Orquestación de contenedores
├── Dockerfile                    # Imagen de la aplicación
├── package.json
├── tsconfig.json
├── README.md
│
├── src/                          # Código fuente principal
│   ├── server.ts                 # Punto de entrada: inicia HTTP server
│   ├── app.ts                    # Configura Express, middlewares globales
│   │
│   ├── config/                   # Configuración centralizada
│   │   ├── database.ts           # Conexión Sequelize a PostgreSQL
│   │   ├── redis.ts              # Conexión Redis
│   │   ├── env.ts                # Carga y valida variables de entorno
│   │   └── metrics.ts            # Inicialización prom-client
│   │
│   ├── modules/                  # Módulos de negocio
│   │   │
│   │   ├── auth/                 # Módulo de autenticación
│   │   │   ├── auth.routes.ts    # POST /auth/register, POST /auth/login, GET /auth/me
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts   # bcrypt, JWT, lógica de sesión
│   │   │   ├── auth.repository.ts# Queries a tabla users
│   │   │   ├── auth.dto.ts       # Data Transfer Objects (Joi/Zod schemas)
│   │   │   └── auth.middleware.ts # Verificación de JWT
│   │   │
│   │   ├── catalog/              # Módulo de catálogo de productos
│   │   │   ├── catalog.routes.ts # GET /products, GET /products/:id,
│   │   │   │                     # GET /products/search, POST /products,
│   │   │   │                     # POST /products/bulk
│   │   │   ├── catalog.controller.ts
│   │   │   ├── catalog.service.ts# Lógica de negocio, paginación, búsqueda
│   │   │   ├── catalog.repository.ts # Queries a tabla products
│   │   │   ├── catalog.cache.ts  # Helpers de Redis para productos
│   │   │   ├── catalog.dto.ts
│   │   │   └── bulk-import/
│   │   │       └── csv-processor.ts # Stream CSV para POST /products/bulk
│   │   │
│   │   ├── orders/               # Módulo de gestión de pedidos
│   │   │   ├── orders.routes.ts  # POST /orders, GET /orders/:id,
│   │   │   │                     # GET /orders/user/:userId,
│   │   │   │                     # POST /orders/invoice
│   │   │   ├── orders.controller.ts
│   │   │   ├── orders.service.ts # Transacciones ACID, validación de stock
│   │   │   ├── orders.repository.ts # Queries a orders y order_items
│   │   │   ├── invoice/
│   │   │   │   └── pdf-generator.ts # PDFKit: genera factura PDF
│   │   │   └── orders.dto.ts
│   │   │
│   │   └── reports/              # Módulo de reportes
│   │       ├── reports.routes.ts # GET /reports/sales, GET /reports/top-products
│   │       ├── reports.controller.ts
│   │       ├── reports.service.ts# Queries de agregación, cache de resultados
│   │       ├── reports.repository.ts # Raw SQL con pg para queries complejas
│   │       └── reports.cache.ts  # TTL extendido para reportes
│   │
│   ├── shared/                   # Código compartido entre módulos
│   │   ├── middleware/
│   │   │   ├── error-handler.ts  # Error handler global de Express
│   │   │   ├── request-logger.ts # Log de cada request con Winston
│   │   │   └── metrics-collector.ts # Middleware que registra latencia en prom-client
│   │   ├── errors/
│   │   │   ├── AppError.ts       # Clase base de errores de aplicación
│   │   │   ├── NotFoundError.ts
│   │   │   ├── ValidationError.ts
│   │   │   └── UnauthorizedError.ts
│   │   ├── utils/
│   │   │   ├── paginate.ts       # Lógica de paginación reutilizable
│   │   │   ├── hash.ts           # Wrapper de bcrypt
│   │   │   └── token.ts          # Wrapper de jsonwebtoken
│   │   └── types/
│   │       └── express.d.ts      # Extensión del tipo Request (user autenticado)
│   │
│   └── models/                   # Modelos Sequelize (mapeo ORM)
│       ├── User.ts
│       ├── Product.ts
│       ├── Order.ts
│       ├── OrderItem.ts
│       └── index.ts              # Registra asociaciones entre modelos
│
├── infra/                        # Infraestructura y configuración de despliegue
│   ├── sql/
│   │   ├── init.sql              # DDL: CREATE TABLE, índices
│   │   └── seed.sql              # Datos iniciales mínimos para development
│   │
│   ├── monitoring/
│   │   ├── prometheus.yml        # Configuración de scraping
│   │   └── grafana/
│   │       ├── dashboards/
│   │       │   └── shopbench.json # Dashboard preconfigurado de Grafana
│   │       └── datasources/
│   │           └── prometheus.yml # DataSource de Grafana apuntando a Prometheus
│   │
│   └── aws/
│       ├── ec2-userdata.sh       # Script de bootstrap para EC2
│       └── cloudwatch-agent.json # Configuración del agente de CloudWatch
│
├── scripts/                      # Scripts utilitarios de operación
│   ├── seed-db.ts                # Pobla la BD con datos de prueba
│   ├── reset-db.ts               # Borra y recrea todas las tablas
│   ├── generate-users.ts         # Genera 1.000 usuarios con Faker
│   ├── generate-products.ts      # Genera 5.000 productos con Faker
│   ├── generate-orders.ts        # Genera 10.000 órdenes con Faker
│   └── measure-deploy-time.sh    # Cronometra el tiempo de despliegue completo
│
├── tests/                        # Pruebas de integración (Jest + Supertest)
│   ├── setup.ts                  # Configuración global de Jest
│   ├── teardown.ts               # Limpieza post-test
│   ├── auth.test.ts
│   ├── catalog.test.ts
│   ├── orders.test.ts
│   └── reports.test.ts
│
└── k6/                           # Scripts de carga k6
    ├── scenarios/
    │   ├── scenario-1-low.js     # 10 VUs, 2 min
    │   ├── scenario-2-medium.js  # 100 VUs, 5 min, flujo completo
    │   ├── scenario-3-high.js    # 200 VUs, pedidos + facturas
    │   └── scenario-4-bulk.js    # 10 workers, carga masiva CSV
    ├── helpers/
    │   ├── auth.js               # Función de login y obtención de token
    │   └── data-generator.js     # Generación de payloads dinámicos
    └── results/                  # Carpeta de salida de reportes k6 (gitignore)
```

### 3.2 Convenciones de Nomenclatura

- **Archivos:** `kebab-case.ts`
- **Clases:** `PascalCase`
- **Funciones y variables:** `camelCase`
- **Constantes de entorno:** `UPPER_SNAKE_CASE`
- **Rutas HTTP:** `/kebab-case/:param`
- **Tablas SQL:** `snake_case`

---

## 4. Alcance Mínimo Experimental

### 4.1 Funcionalidades Obligatorias

Las siguientes funcionalidades son **estrictamente necesarias** para medir todas las métricas definidas en el marco experimental. No se implementan funcionalidades adicionales que no contribuyan directamente a los objetivos de medición.

#### 4.1.1 Módulo de Autenticación (3 endpoints)

| Endpoint | Por qué es obligatorio | Métrica que activa |
|----------|----------------------|-------------------|
| `POST /auth/register` | Inicializa el volumen de usuarios en BD; bcrypt genera carga medible en CPU | CPU bajo concurrencia |
| `POST /auth/login` | Punto de entrada al flujo en Escenarios 2 y 3; introduce latencia de bcrypt en auth | Tiempo de respuesta p95 |
| `GET /auth/me` | Valida JWT en cada request; mide overhead de verificación de token | Throughput en Escenario 1 |

**No se implementa:** recuperación de contraseña, OAuth, refresh tokens, gestión de sesiones.

#### 4.1.2 Catálogo de Productos (5 endpoints)

| Endpoint | Por qué es obligatorio | Métrica que activa |
|----------|----------------------|-------------------|
| `GET /products` | Endpoint más consultado; activa cache de Redis; permite medir cache hit rate | Throughput, RAM (Redis) |
| `GET /products/:id` | Consulta unitaria; referencia para latencia mínima de lectura | Tiempo de respuesta p95 |
| `GET /products/search?q=` | Full-text search sobre 5.000 registros; mide costo de consultas sin índice simple | CPU, latencia |
| `POST /products` | Escritura individual; necesaria para verificar integridad del catálogo | Tasa de errores |
| `POST /products/bulk` | **Núcleo del Escenario 4**; mide I/O intensivo con streams CSV | I/O, throughput batch |

**No se implementa:** gestión de imágenes, variantes de producto, categorías jerárquicas, precios dinámicos.

#### 4.1.3 Gestión de Pedidos (4 endpoints)

| Endpoint | Por qué es obligatorio | Métrica que activa |
|----------|----------------------|-------------------|
| `POST /orders` | **Transacción ACID** con rollback; núcleo del Escenario 3; mide integridad bajo carga | CPU, tasa de errores |
| `GET /orders/:id` | Lectura post-creación; verifica consistencia de datos | Tiempo de respuesta |
| `GET /orders/user/:userId` | Consulta con JOIN a order_items; mide eficiencia de relaciones bajo carga | RAM, CPU |
| `POST /orders/invoice` | Generación de PDF en memoria; introduce carga de I/O + CPU controlada | CPU, RAM |

**No se implementa:** pasarela de pago real, estados de envío, cancelación de pedidos, notificaciones.

#### 4.1.4 Reportes (2 endpoints)

| Endpoint | Por qué es obligatorio | Métrica que activa |
|----------|----------------------|-------------------|
| `GET /reports/sales` | Query de agregación por período sobre tabla orders (10.000 registros) | CPU sostenida, RAM |
| `GET /reports/top-products` | GROUP BY + ORDER BY sobre order_items; mide eficiencia de queries complejas | CPU, latencia p99 |

**No se implementa:** reportes en PDF/Excel, exportación, dashboards de negocio.

#### 4.1.5 Endpoints Transversales Obligatorios

| Endpoint | Propósito |
|----------|-----------|
| `GET /health` | Healthcheck para Docker y balanceadores de carga |
| `GET /metrics` | Exposición de métricas Prometheus (`prom-client`) |

### 4.2 Funcionalidades Excluidas del Alcance

Las siguientes funcionalidades quedan **explícitamente fuera del alcance experimental** para no introducir variables de confusión en las métricas:

- Frontend (UI web o móvil)
- Pasarela de pagos real
- Envío de correos electrónicos
- Almacenamiento de archivos (S3 o similar)
- Notificaciones push o WebSockets
- Panel de administración
- Multitenancy
- Internacionalización (i18n)
- Rate limiting avanzado por usuario

---

## 5. Datos para Pruebas

### 5.1 Estrategia de Datos

Se priorizan fuentes gratuitas, abiertas y reproducibles. Todos los datos deben poder generarse o descargarse sin costo y sin registro obligatorio. El script `scripts/seed-db.ts` integra estas fuentes para poblar la base de datos con los volúmenes definidos en el marco experimental.

### 5.2 Fuentes por Entidad

#### 5.2.1 Productos (objetivo: 5.000 registros)

**Fuente 1 — @faker-js/faker (generación sintética)**

| Campo | Detalle |
|-------|---------|
| URL | https://fakerjs.dev |
| Tipo de datos | Generación sintética en tiempo de ejecución |
| Cantidad | Ilimitada (configurable) |
| Ventajas | Sin dependencia de red; reproducible con `faker.seed()`; genera nombre, precio, categoría, descripción; control total del esquema |
| Limitaciones | Datos no reales; descripciones genéricas; precios no representativos del mercado |

```typescript
// Ejemplo de generación de producto con Faker
import { faker } from "@faker-js/faker";

faker.seed(42); // Reproducibilidad garantizada

const product = {
  name: faker.commerce.productName(),
  description: faker.commerce.productDescription(),
  price: parseFloat(faker.commerce.price({ min: 10, max: 2000 })),
  category: faker.commerce.department(),
  stock: faker.number.int({ min: 0, max: 500 }),
};
```

**Fuente 2 — Best Buy Products Dataset (Kaggle)**

| Campo | Detalle |
|-------|---------|
| URL | https://www.kaggle.com/datasets/paramaggarwal/fashion-product-images-dataset (variante electronics) |
| Tipo de datos | CSV con productos reales de electrónica |
| Cantidad | ~1.800 productos |
| Ventajas | Datos reales de electrónica (alineados con el caso ShopBench); nombres y precios reales; categorías estructuradas |
| Limitaciones | Requiere cuenta gratuita en Kaggle; algunos campos deben mapearse al esquema de ShopBench |

**Fuente 3 — Open Food Facts / Open Products Data**

| Campo | Detalle |
|-------|---------|
| URL | https://world.openfoodfacts.org/data |
| Tipo de datos | JSON/CSV de productos reales |
| Cantidad | +3.000.000 registros (usar subconjunto) |
| Ventajas | Completamente abierto; API REST disponible; volumen suficiente para cualquier prueba |
| Limitaciones | Datos de alimentos, no electrónica; requiere transformación para adaptarse al esquema |

#### 5.2.2 Usuarios (objetivo: 1.000 registros)

**Fuente principal — @faker-js/faker**

| Campo | Detalle |
|-------|---------|
| URL | https://fakerjs.dev |
| Tipo de datos | Generación sintética |
| Cantidad | Ilimitada |
| Ventajas | Genera email, nombre, contraseña (ya hasheada con bcrypt); esquema exacto; sin datos personales reales |
| Limitaciones | Emails no verificables; sin comportamiento de compra real |

**Fuente complementaria — RandomUser.me API**

| Campo | Detalle |
|-------|---------|
| URL | https://randomuser.me/api/?results=1000&format=json |
| Tipo de datos | JSON con perfiles de usuario generados |
| Cantidad | Hasta 5.000 por request |
| Ventajas | Gratuito, sin registro; entrega nombre, email, avatar, país; formato JSON directo |
| Limitaciones | Dependencia de red en tiempo de seed; los emails no son únicos garantizados entre sesiones |

#### 5.2.3 Pedidos (objetivo: 10.000 registros)

**Fuente — Generación sintética con Faker + lógica relacional**

| Campo | Detalle |
|-------|---------|
| URL | https://fakerjs.dev |
| Tipo de datos | Generación sintética relacional |
| Cantidad | Ilimitada |
| Ventajas | Respeta las claves foráneas entre users, products y orders; garantiza integridad referencial; permite simular distribución temporal realista de pedidos |
| Limitaciones | No refleja patrones de compra reales; todos los pedidos tienen probabilidades uniformes |

```typescript
// Esquema de generación de pedidos relacionales
const order = {
  user_id: faker.helpers.arrayElement(userIds),
  status: faker.helpers.arrayElement(["pending", "completed", "cancelled"]),
  created_at: faker.date.between({
    from: "2024-01-01",
    to: "2025-01-01",
  }),
  items: Array.from({ length: faker.number.int({ min: 1, max: 5 }) }, () => ({
    product_id: faker.helpers.arrayElement(productIds),
    quantity: faker.number.int({ min: 1, max: 10 }),
  })),
};
```

#### 5.2.4 Datos Transaccionales (para reportes)

**Fuente — Brazilian E-Commerce Public Dataset (Kaggle/Olist)**

| Campo | Detalle |
|-------|---------|
| URL | https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce |
| Tipo de datos | CSV con transacciones reales de e-commerce |
| Cantidad | ~100.000 pedidos, ~112.000 clientes, ~32.000 productos |
| Ventajas | Datos reales de comercio electrónico; incluye timestamps, valores de pedido, estados; útil para validar que los reportes retornan resultados realistas; licencia CC BY-NC-SA 4.0 |
| Limitaciones | Requiere cuenta Kaggle; datos en portugués; necesita ETL para adaptarse al esquema de ShopBench |

### 5.3 Resumen de Fuentes por Prioridad

| Entidad | Fuente primaria | Fuente de respaldo | Cantidad objetivo |
|---------|----------------|-------------------|-------------------|
| Productos | @faker-js/faker | Best Buy Dataset (Kaggle) | 5,000 |
| Usuarios | @faker-js/faker | RandomUser.me API | 1,000 |
| Pedidos | @faker-js/faker (relacional) | Olist Dataset (Kaggle) | 10,000 |
| Ítems de pedido | Generados con pedidos | — | ~25,000 |

### 5.4 Script de Seed Recomendado

```bash
# Orden de ejecución del seed (respetar dependencias referenciales)
npm run seed:users      # 1° — sin dependencias
npm run seed:products   # 2° — sin dependencias
npm run seed:orders     # 3° — depende de users y products

# Equivalente completo
npm run seed:all
```

---

## 6. Referencias

Brikman, Y. (2022). *Terraform: Up and running* (3rd ed.). O'Reilly Media.

Burns, B., Grant, B., Oppenheimer, D., Brewer, E., & Wilkes, J. (2016). Borg, Omega, and Kubernetes. *ACM Queue*, *14*(1), 70–93. https://doi.org/10.1145/2898442.2898444

Faker.js. (2024). *@faker-js/faker documentation*. https://fakerjs.dev

Fielding, R. T. (2000). *Architectural styles and the design of network-based software architectures* [Doctoral dissertation, University of California, Irvine]. https://ics.uci.edu/~fielding/pubs/dissertation/top.htm

Grafana Labs. (2024). *Grafana documentation*. https://grafana.com/docs/grafana/latest/

Gruntwork, Inc. (2024). *k6 open-source load testing documentation*. https://grafana.com/docs/k6/latest/

Newman, S. (2021). *Building microservices: Designing fine-grained systems* (2nd ed.). O'Reilly Media.

Prometheus Authors. (2024). *Prometheus documentation*. https://prometheus.io/docs/introduction/overview/

RandomUser.me. (2024). *Random user generator API*. https://randomuser.me

Richardson, C. (2018). *Microservices patterns: With examples in Java*. Manning Publications.

Sridharan, C. (2018). *Distributed systems observability*. O'Reilly Media.

Wiggins, A. (2017). *The twelve-factor app*. https://12factor.net

---

*Nota del documento.* Este plan de implementación fue elaborado como guía técnica operativa para el agente de IA desarrollador del proyecto ShopBench, en el contexto de una investigación de tesis de posgrado sobre comparación de arquitecturas de software. El documento debe actualizarse si cambian los requisitos del marco experimental.

---

**Fin del documento — Versión 1.0**
