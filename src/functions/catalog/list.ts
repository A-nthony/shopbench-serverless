import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { Op } from 'sequelize';
import { getDb } from '../../lib/db';
import { getRedis } from '../../lib/redis';
import { ok, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import Product from '../../lib/models/Product';

async function list(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const query: Record<string, string> = event.queryStringParameters || {};
  const page = parseInt(query.page || '1', 10);
  const limit = parseInt(query.limit || '20', 10);
  const category = query.category;

  if (page < 1 || limit < 1 || limit > 100) {
    return badRequest('page debe ser >= 1 y limit entre 1 y 100');
  }

  await getDb();
  const redis = await getRedis();

  const cacheKey = `products:list:p${page}:l${limit}:c${category || 'all'}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return ok(JSON.parse(cached as string));
  }

  const where: any = {};
  if (category) {
    where.category = { [Op.iLike]: category };
  }

  const { rows, count } = await Product.findAndCountAll({
    where,
    limit,
    offset: (page - 1) * limit,
    order: [['created_at', 'DESC']],
  });

  const result = {
    products: rows,
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit),
    },
  };

  await redis.set(cacheKey, JSON.stringify(result), { EX: parseInt(process.env.REDIS_TTL_PRODUCTS || '300', 10) });

  return ok(result);
}

export const handler = withErrorHandler(list);
