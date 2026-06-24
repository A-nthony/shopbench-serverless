# Por qué RDS Proxy (justificación experimental)

## El problema: Lambda + bases de datos SQL

Cada invocación de una función Lambda puede ejecutarse en un *execution environment*
distinto. En un pico de carga, AWS escala horizontalmente creando cientos de entornos
concurrentes. Si cada uno abre su propia conexión TCP a PostgreSQL:

- PostgreSQL asigna un proceso del lado del servidor por conexión (modelo *process-per-connection*).
- `db.t3.micro` tiene un límite práctico de ~80–100 conexiones (`max_connections`).
- Con concurrencia serverless real, ese límite se agota en segundos y las nuevas
  invocaciones fallan con `FATAL: remaining connection slots are reserved` o `too many clients`.
- Aun por debajo del límite, abrir/cerrar conexiones en cada cold start añade latencia
  (handshake TLS + autenticación) y satura la CPU del motor.

El patrón de "reutilizar la conexión fuera del handler" (que sí aplicamos en `src/lib/db.ts`)
mitiga el problema **dentro** de un mismo entorno *warm*, pero no resuelve la explosión de
conexiones **entre** entornos concurrentes.

## La solución: RDS Proxy

RDS Proxy se interpone entre las Lambdas y RDS:

- Mantiene un *pool* de conexiones tibias hacia RDS y las **multiplexa** entre las muchas
  conexiones cortas que abren las Lambdas. Cientos de clientes Lambda comparten una decena
  de conexiones reales a la base.
- Absorbe los picos: las Lambdas no tumban la instancia RDS.
- Gestiona credenciales vía Secrets Manager e IAM auth, sin password en el código.
- Mejora la resiliencia ante failover.

Por esto RDS Proxy es **prácticamente obligatorio** para arquitecturas serverless con SQL,
y forma parte del diseño que este experimento compara contra el monolito/microservicios.

## Configuración en este proyecto

- Proxy: `shopbench-proxy` → target `shopbench-db`.
- Autenticación: Secrets Manager (`shopbench/rds/credentials`) + IAM auth habilitado.
- Las Lambdas se conectan al **endpoint del proxy** (`DB_HOST`), nunca al endpoint directo de RDS.
