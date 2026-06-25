#!/usr/bin/env bash
# Reactiva la infraestructura de pago tras aws-stop-all.sh.
# - RDS: start (esperar ~10 min a 'available').
# - ElastiCache: recrear cluster.
# - RDS Proxy: recrear (requiere RDS 'available').
# OJO: los endpoints de Redis y del Proxy pueden cambiar. Actualizar infra/aws-resources.md.
set -euo pipefail

PROFILE="${AWS_PROFILE:-shopbench}"
REGION="${AWS_REGION:-us-east-1}"
ACCOUNT="${AWS_ACCOUNT:-051918171523}"
P=(--profile "$PROFILE" --region "$REGION")

RDS_SG=sg-06a1bdde62c0d2718
REDIS_SG=sg-01b0bb445d158a274
SECRET_ARN="arn:aws:secretsmanager:${REGION}:${ACCOUNT}:secret:shopbench/rds/credentials"
PROXY_ROLE_ARN="arn:aws:iam::${ACCOUNT}:role/shopbench-rds-proxy-role"

echo "==> Arrancando RDS shopbench-db..."
STATUS=$(aws rds describe-db-instances --db-instance-identifier shopbench-db "${P[@]}" \
  --query 'DBInstances[0].DBInstanceStatus' --output text 2>/dev/null || echo "absent")
if [ "$STATUS" = "stopped" ]; then
  aws rds start-db-instance --db-instance-identifier shopbench-db "${P[@]}" >/dev/null
  echo "    RDS arrancando..."
else
  echo "    RDS en estado '$STATUS' — no se arranca"
fi

echo "==> Recreando ElastiCache shopbench-redis..."
aws elasticache create-cache-cluster \
  --cache-cluster-id shopbench-redis \
  --engine redis --engine-version 7.1 \
  --cache-node-type cache.t3.micro --num-cache-nodes 1 \
  --cache-subnet-group-name shopbench-redis-subnets \
  --security-group-ids "$REDIS_SG" "${P[@]}" >/dev/null 2>&1 \
  && echo "    redis creándose" || echo "    redis ya existe / error (revisar)"

echo "==> Esperando a que RDS esté 'available' antes de recrear el proxy..."
aws rds wait db-instance-available --db-instance-identifier shopbench-db "${P[@]}"

echo "==> Recreando RDS Proxy shopbench-proxy..."
SUBNETS=(subnet-0df1bc4d787ec4da0 subnet-070195c236430b77e subnet-07f64aed26eec286d)
aws rds create-db-proxy \
  --db-proxy-name shopbench-proxy \
  --engine-family POSTGRESQL \
  --auth "AuthScheme=SECRETS,SecretArn=${SECRET_ARN},IAMAuth=DISABLED" \
  --role-arn "$PROXY_ROLE_ARN" \
  --vpc-subnet-ids "${SUBNETS[@]}" \
  --vpc-security-group-ids "$RDS_SG" \
  --require-tls "${P[@]}" >/dev/null 2>&1 \
  && echo "    proxy creándose" || echo "    proxy ya existe / error (revisar)"

aws rds wait db-proxy-available --db-proxy-name shopbench-proxy "${P[@]}" 2>/dev/null || true
echo "==> Registrando target del proxy hacia shopbench-db..."
aws rds register-db-proxy-targets --db-proxy-name shopbench-proxy \
  --db-instance-identifiers shopbench-db "${P[@]}" >/dev/null 2>&1 \
  && echo "    target registrado" || echo "    target ya registrado / error"

echo "==> Listo. Verificar endpoints nuevos:"
aws rds describe-db-proxies --db-proxy-name shopbench-proxy "${P[@]}" \
  --query 'DBProxies[0].Endpoint' --output text 2>/dev/null || true
aws elasticache describe-cache-clusters --cache-cluster-id shopbench-redis --show-cache-node-info "${P[@]}" \
  --query 'CacheClusters[0].CacheNodes[0].Endpoint.Address' --output text 2>/dev/null || true
echo "    -> actualizar infra/aws-resources.md y env vars de despliegue."
