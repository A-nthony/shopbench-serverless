import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getDb } from '../../lib/db';
import { requireAuth } from '../../lib/auth-guard';
import { ok } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import User from '../../lib/models/User';

async function me(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const auth = requireAuth(event);

  await getDb();

  const user = await User.findByPk(auth.userId, {
    attributes: { exclude: ['password_hash'] },
  });

  if (!user) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Usuario no encontrado' }),
    };
  }

  return ok(user);
}

export const handler = withErrorHandler(me);
