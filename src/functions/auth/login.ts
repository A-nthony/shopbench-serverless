import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import bcrypt from 'bcrypt';
import Joi from 'joi';
import { getDb } from '../../lib/db';
import { signToken } from '../../lib/jwt';
import { ok, unauthorized, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import User from '../../lib/models/User';

const schema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

async function login(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const body = JSON.parse(event.body || '{}');

  const { error, value } = schema.validate(body);
  if (error) {
    return badRequest(error.details[0].message);
  }

  await getDb();

  const user = await User.findOne({ where: { email: value.email } });
  if (!user) {
    return unauthorized();
  }

  const valid = await bcrypt.compare(value.password, user.password_hash);
  if (!valid) {
    return unauthorized();
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return ok({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
  });
}

export const handler = withErrorHandler(login);
