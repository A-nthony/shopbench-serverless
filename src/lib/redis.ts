import { createClient, RedisClientType } from 'redis';
import logger from './logger';

let client: RedisClientType | null = null;

export async function getRedis(): Promise<RedisClientType> {
  if (client?.isOpen) {
    return client;
  }

  client = createClient({
    url: `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || '6379'}`,
  });

  client.on('error', (err) => logger.error('Redis Client Error', { error: err.message }));

  await client.connect();

  return client;
}
