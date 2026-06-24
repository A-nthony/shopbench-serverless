import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getDb } from '../../lib/db';
import { requireAuth } from '../../lib/auth-guard';
import { ok, notFound } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import { Order, OrderItem } from '../../lib/models';

async function get(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const auth = requireAuth(event);
  const pathParams: Record<string, string> = event.pathParameters || {};
  const id = parseInt(pathParams.id || '', 10);

  if (!id) {
    return notFound('ID de pedido inválido');
  }

  await getDb();

  const order = await Order.findByPk(id, {
    include: [{ model: OrderItem }],
  });

  if (!order) {
    return notFound('Pedido no encontrado');
  }

  if (order.user_id !== auth.userId) {
    return {
      statusCode: 403,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: 'No tienes acceso a este pedido' }),
    };
  }

  return ok(order);
}

export const handler = withErrorHandler(get);
