import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { Op } from 'sequelize';
import { getDb } from '../../lib/db';
import { ok, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import Product from '../../lib/models/Product';

async function search(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const query: Record<string, string> = event.queryStringParameters || {};
  const q = query.q?.trim();
  if (!q) {
    return badRequest('Parámetro "q" es requerido');
  }

  await getDb();

  const products = await Product.findAll({
    where: {
      [Op.or]: [
        { name: { [Op.iLike]: `%${q}%` } },
        { description: { [Op.iLike]: `%${q}%` } },
        { category: { [Op.iLike]: `%${q}%` } },
      ],
    },
    limit: 50,
    order: [['name', 'ASC']],
  });

  return ok({ products, query: q, total: products.length });
}

export const handler = withErrorHandler(search);
