import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import Joi from 'joi';
import { Op, literal } from 'sequelize';
import { getDb } from '../../lib/db';
import { getRedis } from '../../lib/redis';
import { requireAuth } from '../../lib/auth-guard';
import { created, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import { Order, OrderItem, Product } from '../../lib/models';

const itemSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  quantity: Joi.number().integer().min(1).max(100).required(),
});

const schema = Joi.object({
  items: Joi.array().items(itemSchema).min(1).required(),
});

async function create(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const auth = requireAuth(event);

  const body = JSON.parse(event.body || '{}');
  const { error, value } = schema.validate(body);
  if (error) {
    return badRequest(error.details[0].message);
  }

  const sequelize = getDb();

  const result = await sequelize.transaction(async (t) => {
    let total = 0;
    const orderItems: any[] = [];

    for (const item of value.items) {
      const product = await Product.findByPk(item.product_id, {
        transaction: t,
      });

      if (!product) {
        throw Object.assign(new Error(`Producto ${item.product_id} no encontrado`), { statusCode: 404 });
      }

      if (product.stock < item.quantity) {
        throw Object.assign(new Error(`Stock insuficiente para ${product.name}: disponible ${product.stock}, solicitado ${item.quantity}`), { statusCode: 400 });
      }

      await Product.update(
        { stock: literal(`stock - ${item.quantity}`) },
        { where: { id: item.product_id, stock: { [Op.gte]: item.quantity } }, transaction: t }
      );

      const lineTotal = parseFloat(product.price.toString()) * item.quantity;
      total += lineTotal;

      orderItems.push({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: product.price,
      });
    }

    const order = await Order.create(
      { user_id: auth.userId, total },
      { transaction: t }
    );

    const itemsWithOrderId = orderItems.map((oi) => ({
      ...oi,
      order_id: order.id,
    }));

    await OrderItem.bulkCreate(itemsWithOrderId, { transaction: t });

    try {
      const redis = await getRedis();
      await redis.del('reports:*').catch(() => {});
    } catch {
      // Redis no disponible no debe romper la transacción
    }

    return {
      order: { ...order.toJSON(), items: itemsWithOrderId },
    };
  });

  return created(result);
}

export const handler = withErrorHandler(create);
