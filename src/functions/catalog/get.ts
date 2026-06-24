import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getDb } from '../../lib/db';
import { getRedis } from '../../lib/redis';
import { ok, notFound } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import Product from '../../lib/models/Product';

async function get(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const pathParams: Record<string, string> = event.pathParameters || {};
  const id = parseInt(pathParams.id || '', 10);
  if (!id) {
    return notFound('ID de producto inválido');
  }

  await getDb();
  const redis = await getRedis();

  const cacheKey = `products:detail:${id}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return ok(JSON.parse(cached as string));
  }

  const product = await Product.findByPk(id);
  if (!product) {
    return notFound('Producto no encontrado');
  }

  await redis.set(cacheKey, JSON.stringify(product), { EX: parseInt(process.env.REDIS_TTL_PRODUCTS || '300', 10) });

  return ok(product);
}

export const handler = withErrorHandler(get);
