import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getDb } from '../../lib/db';
import { requireAuth } from '../../lib/auth-guard';
import { ok, notFound } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import { Order, OrderItem } from '../../lib/models';

async function list(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const auth = requireAuth(event);
  const pathParams: Record<string, string> = event.pathParameters || {};
  const userId = parseInt(pathParams.userId || '', 10);

  if (!userId) {
    return notFound('ID de usuario inválido');
  }

  if (userId !== auth.userId) {
    return {
      statusCode: 403,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: 'No puedes ver pedidos de otros usuarios' }),
    };
  }

  await getDb();

  const orders = await Order.findAll({
    where: { user_id: userId },
    include: [{ model: OrderItem }],
    order: [['created_at', 'DESC']],
  });

  return ok({ orders });
}

export const handler = withErrorHandler(list);
