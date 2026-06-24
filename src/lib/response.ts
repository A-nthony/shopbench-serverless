import { APIGatewayProxyResult } from 'aws-lambda';

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': 'true',
};

export function ok(body: unknown): APIGatewayProxyResult {
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify(body),
  };
}

export function created(body: unknown): APIGatewayProxyResult {
  return {
    statusCode: 201,
    headers,
    body: JSON.stringify(body),
  };
}

export function badRequest(message: string): APIGatewayProxyResult {
  return {
    statusCode: 400,
    headers,
    body: JSON.stringify({ error: message }),
  };
}

export function unauthorized(): APIGatewayProxyResult {
  return {
    statusCode: 401,
    headers,
    body: JSON.stringify({ error: 'No autorizado' }),
  };
}

export function notFound(message = 'Recurso no encontrado'): APIGatewayProxyResult {
  return {
    statusCode: 404,
    headers,
    body: JSON.stringify({ error: message }),
  };
}

export function serverError(error?: string): APIGatewayProxyResult {
  return {
    statusCode: 500,
    headers,
    body: JSON.stringify({ error: error || 'Error interno del servidor' }),
  };
}
