import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import bcrypt from 'bcrypt';
import Joi from 'joi';
import { getDb } from '../../lib/db';
import { signToken } from '../../lib/jwt';
import { created, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import User from '../../lib/models/User';

const schema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).max(100).required(),
  name: Joi.string().optional(),
});

async function register(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const body = JSON.parse(event.body || '{}');

  const { error, value } = schema.validate(body);
  if (error) {
    return badRequest(error.details[0].message);
  }

  await getDb();

  const existing = await User.findOne({ where: { email: value.email } });
  if (existing) {
    return badRequest('El email ya está registrado');
  }

  const password_hash = await bcrypt.hash(value.password, parseInt(process.env.BCRYPT_ROUNDS || '10', 10));

  const user = await User.create({
    email: value.email,
    password_hash,
    role: 'user',
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return created({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    },
    token,
  });
}

export const handler = withErrorHandler(register);
