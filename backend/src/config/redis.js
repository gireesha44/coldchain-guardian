import IORedis from 'ioredis';
import { env } from './env.js';

const activeConnections = new Set();

function formatSafeRedisTarget(redisUrl) {
  try {
    const parsed = new URL(redisUrl);
    return `${parsed.hostname}:${parsed.port || '6379'}`;
  } catch {
    return 'configured Redis endpoint';
  }
}

/**
 * Creates a dedicated ioredis client using REDIS_URL from environment variables.
 * - Workers require maxRetriesPerRequest: null (BullMQ blocking commands).
 * - Queue producers disable offline queueing so HTTP API requests fail fast
 *   instead of hanging when Redis is unavailable.
 */
export function createRedisConnection({ forWorker = false } = {}) {
  if (!env.redisUrl) {
    throw new Error('REDIS_URL is not configured in environment variables');
  }

  const target = formatSafeRedisTarget(env.redisUrl);

  const client = new IORedis(env.redisUrl, {
    maxRetriesPerRequest: forWorker ? null : 1,
    enableOfflineQueue: forWorker,
    connectTimeout: 5000,
    retryStrategy(times) {
      if (!forWorker && times > 3) {
        return null;
      }
      return Math.min(times * 500, 5000);
    },
  });

  activeConnections.add(client);

  client.on('connect', () => {
    console.log(`[Redis] Connected to ${target} (${forWorker ? 'worker' : 'queue'})`);
  });

  client.on('error', (error) => {
    // Log message only so credentials in REDIS_URL are never exposed
    console.error(
      `[Redis] Connection error (${forWorker ? 'worker' : 'queue'}):`,
      error?.message || 'Unknown Redis error'
    );
  });

  client.on('close', () => {
    activeConnections.delete(client);
  });

  return client;
}

/**
 * Gracefully closes all tracked Redis connections during shutdown.
 */
export async function closeRedisConnections() {
  const clients = Array.from(activeConnections);
  await Promise.allSettled(
    clients.map(async (client) => {
      try {
        if (client.status !== 'end') {
          await client.quit();
        }
      } catch {
        client.disconnect();
      } finally {
        activeConnections.delete(client);
      }
    })
  );
}
