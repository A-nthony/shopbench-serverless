# Ejecución del Seed en RDS (Fase 9)

**Fecha:** 2026-06-24 · **Objetivo:** poblar RDS con el mismo dataset que el monolito
y los microservicios para una comparación justa.

## Dataset generado

| Tabla | Conteo | Objetivo |
|---|---:|---:|
| users | 1,000 | 1,000 ✅ |
| products | 5,000 | 5,000 ✅ |
| orders | 10,000 | 10,000 ✅ |
| order_items | 29,855 | variable (ver nota) |

**Tiempo total de ejecución:** 26.2s (users 1.3s · products 1.4s · orders 21.6s).

## Reproducibilidad

- Los generadores (`scripts/seed/generate-*.ts`) son **copia exacta** de los del monolito,
  con `faker.seed(42)`. Garantiza que emails, nombres y descripciones de productos sean
  idénticos a las otras dos arquitecturas.
- **Nota honesta sobre `order_items`:** `generate-orders.ts` usa `Math.random()` (no
  sembrable) para el número de ítems por pedido y las cantidades. Por eso el total de
  `order_items` puede variar entre ejecuciones y entre arquitecturas. Los **volúmenes
  comparados en el experimento son los 3 principales** (users, products, orders), que sí
  son idénticos por construcción. Esta característica es heredada del diseño del monolito.

## Procedimiento exacto

El seed se ejecuta **una sola vez**, contra el **endpoint directo de RDS** (no el proxy):
el proxy multiplexa conexiones y ralentiza la carga batch; además el seed corre desde la
máquina del autor, fuera de la VPC.

```bash
# 1) Acceso temporal a RDS (RDS es privado): habilitar acceso público + abrir solo mi IP
MYIP=$(curl -s https://checkip.amazonaws.com)
aws ec2 authorize-security-group-ingress --group-id sg-06a1bdde62c0d2718 \
  --ip-permissions IpProtocol=tcp,FromPort=5432,ToPort=5432,IpRanges="[{CidrIp=$MYIP/32}]" \
  --profile shopbench --region us-east-1
aws rds modify-db-instance --db-instance-identifier shopbench-db \
  --publicly-accessible --apply-immediately --profile shopbench --region us-east-1
# (esperar a que el endpoint resuelva a IP pública)

# 2) Ejecutar el seed (TLS obligatorio). El script TRUNCA las tablas antes de cargar.
DB_HOST=<ip-publica-rds> DB_PORT=5432 DB_NAME=shopbench DB_USER=shopbench_admin \
DB_PASSWORD=<master-pass> DB_SSL=true DB_POOL_MAX=20 NODE_ENV=production \
npx ts-node --transpile-only scripts/seed/seed-db.ts

# 3) Revertir: quitar acceso público y la regla de IP
aws rds modify-db-instance --db-instance-identifier shopbench-db \
  --no-publicly-accessible --apply-immediately --profile shopbench --region us-east-1
aws ec2 revoke-security-group-ingress --group-id sg-06a1bdde62c0d2718 \
  --ip-permissions IpProtocol=tcp,FromPort=5432,ToPort=5432,IpRanges="[{CidrIp=$MYIP/32}]" \
  --profile shopbench --region us-east-1
```

> La contraseña master está en Secrets Manager (`shopbench/rds/credentials`) y en
> `.env.deploy.dev` (gitignored). El script `seed-db.ts` ejecuta `TRUNCATE ... RESTART
> IDENTITY CASCADE` antes de cargar, por lo que parte siempre de un estado limpio
> (esto eliminó los datos del smoke test de la Fase 8).

## Snapshot post-seed

- Snapshot manual de RDS: **`shopbench-db-postseed-20260624`**.
- Permite restaurar el estado poblado limpio si las mediciones corrompen los datos.
- Restaurar: `aws rds restore-db-instance-from-db-snapshot ...` (crea una instancia nueva).
