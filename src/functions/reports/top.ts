import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { QueryTypes } from 'sequelize';
import { getDb } from '../../lib/db';
import { getRedis } from '../../lib/redis';
import { ok, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';

async function top(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const query: Record<string, string> = event.queryStringParameters || {};
  const limit = Math.min(parseInt(query.limit || '10', 10), 50);

  if (limit < 1) {
    return badRequest('limit debe ser >= 1');
  }

  await getDb();
  const redis = await getRedis();

  const cacheKey = `reports:top:${limit}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return ok(JSON.parse(cached as string));
  }

  const sequelize = getDb();

  const rows = await sequelize.query(
    `SELECT p.id, p.name, p.category, SUM(oi.quantity) as total_sold, SUM(oi.quantity * oi.unit_price) as total_revenue
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     GROUP BY p.id, p.name, p.category
     ORDER BY total_sold DESC
     LIMIT :limit`,
    {
      replacements: { limit },
      type: QueryTypes.SELECT,
    }
  );

  const result = { products: rows, limit };

  await redis.set(cacheKey, JSON.stringify(result), { EX: parseInt(process.env.REDIS_TTL_REPORTS || '600', 10) });

  return ok(result);
}

export const handler = withErrorHandler(top);
