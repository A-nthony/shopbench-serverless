import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { QueryTypes } from 'sequelize';
import { getDb } from '../../lib/db';
import { getRedis } from '../../lib/redis';
import { ok, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';

async function sales(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const query: Record<string, string> = event.queryStringParameters || {};
  const startDate = query.startDate;
  const endDate = query.endDate;

  if (!startDate || !endDate) {
    return badRequest('startDate y endDate son requeridos (YYYY-MM-DD)');
  }

  await getDb();
  const redis = await getRedis();

  const cacheKey = `reports:sales:${startDate}:${endDate}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return ok(JSON.parse(cached as string));
  }

  const sequelize = getDb();

  const rows = await sequelize.query(
    `SELECT DATE(created_at) as day, COUNT(*) as orders, SUM(total) as revenue
     FROM orders
     WHERE DATE(created_at) >= :startDate AND DATE(created_at) <= :endDate
     GROUP BY DATE(created_at)
     ORDER BY day ASC`,
    {
      replacements: { startDate, endDate },
      type: QueryTypes.SELECT,
    }
  );

  const result = { sales: rows, startDate, endDate };

  await redis.set(cacheKey, JSON.stringify(result), { EX: parseInt(process.env.REDIS_TTL_REPORTS || '600', 10) });

  return ok(result);
}

export const handler = withErrorHandler(sales);
