import { APIGatewayProxyEvent } from 'aws-lambda';
import { verifyToken } from './jwt';

interface AuthPayload {
  userId: number;
  email: string;
  role: string;
}

export function requireAuth(event: APIGatewayProxyEvent): AuthPayload {
  const authHeader = event.headers?.Authorization || event.headers?.authorization;

  if (!authHeader) {
    throw new Error('UNAUTHORIZED');
  }

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : authHeader;

  try {
    return verifyToken(token);
  } catch {
    throw new Error('UNAUTHORIZED');
  }
}
