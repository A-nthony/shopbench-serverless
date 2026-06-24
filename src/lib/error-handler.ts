import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import { serverError, unauthorized, notFound, badRequest } from './response';
import logger from './logger';

type Handler = (event: APIGatewayProxyEvent, context: Context) => Promise<APIGatewayProxyResult>;

export function withErrorHandler(handler: Handler): Handler {
  return async (event: APIGatewayProxyEvent, context: Context): Promise<APIGatewayProxyResult> => {
    try {
      return await handler(event, context);
    } catch (error: any) {
      logger.error('Handler error', {
        error: error.message,
        path: event.path,
        method: event.httpMethod,
        requestId: context.awsRequestId,
      });

      if (error.message === 'UNAUTHORIZED') {
        return unauthorized();
      }

      if (error.message === 'NOT_FOUND') {
        return notFound();
      }

      if (error.name === 'ValidationError' || error.message?.includes('validation')) {
        return badRequest(error.message);
      }

      if (error.statusCode === 400) {
        return badRequest(error.message);
      }

      if (error.statusCode === 404) {
        return notFound(error.message);
      }

      return serverError(error.message);
    }
  };
}
