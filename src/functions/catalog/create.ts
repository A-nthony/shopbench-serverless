import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import Joi from 'joi';
import { getDb } from '../../lib/db';
import { getRedis } from '../../lib/redis';
import { requireAuth } from '../../lib/auth-guard';
import { created, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import Product from '../../lib/models/Product';

const schema = Joi.object({
  name: Joi.string().required().max(255),
  description: Joi.string().allow('', null).max(2000),
  price: Joi.number().positive().required(),
  category: Joi.string().required().max(100),
  stock: Joi.number().integer().min(0).default(0),
});

async function create(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  requireAuth(event);

  const body = JSON.parse(event.body || '{}');

  const { error, value } = schema.validate(body);
  if (error) {
    return badRequest(error.details[0].message);
  }

  await getDb();
  const redis = await getRedis();

  const product = await Product.create({
    name: value.name,
    description: value.description || null,
    price: value.price,
    category: value.category,
    stock: value.stock,
  });

  await redis.del('products:list:*').catch(() => {});

  return created(product);
}

export const handler = withErrorHandler(create);
