import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'bullmq';
import { env } from '../config/env.js';
import {
  closeRedisConnections,
  createRedisConnection,
} from '../config/redis.js';
import { ALERT_NOTIFICATION_QUEUE } from '../queues/alertNotification.queue.js';

/**
 * Simulated alert notification job processor.
 * Does NOT send real emails or SMS messages; logs the simulated dispatch payload.
 */
export async function processAlertNotificationJob(job) {
  const payload = job?.data || {};

  if (!payload.alertId || !payload.message) {
    throw new Error('Notification job payload missing required alertId or message');
  }

  if (process.env.NODE_ENV === 'development' && payload.simulateFailure === true) {
    throw new Error('Simulated notification delivery failure for retry testing');
  }

  // Simulated async dispatch delay
  await new Promise((resolve) => setTimeout(resolve, 150));

  const processedAt = new Date().toISOString();

  console.log(
    `[SIMULATED NOTIFICATION] Job ${job.id} | Alert ${payload.alertId} | ` +
      `Severity: ${payload.severity} | Type: ${payload.alertType} | ` +
      `Shipment: ${payload.shipmentCode || payload.shipmentId} (${payload.medicineName || 'Medicine'}) | ` +
      `Temp: ${payload.observedTemperature}°C | Message: "${payload.message}" | ` +
      `Channels: [simulated-email, simulated-sms]`
  );

  return {
    delivered: true,
    simulated: true,
    channels: ['simulated-email', 'simulated-sms'],
    alertId: payload.alertId,
    processedAt,
  };
}

export function startAlertNotificationWorker() {
  if (!env.redisUrl) {
    console.error('[Worker] REDIS_URL is not configured. Cannot start alert notification worker.');
    process.exit(1);
  }

  const connection = createRedisConnection({ forWorker: true });

  const worker = new Worker(
    ALERT_NOTIFICATION_QUEUE,
    processAlertNotificationJob,
    {
      connection,
      concurrency: 5,
    }
  );

  worker.on('ready', () => {
    console.log(
      `[Worker] Alert notification worker listening on queue "${ALERT_NOTIFICATION_QUEUE}"`
    );
  });

  worker.on('completed', (job, result) => {
    console.log(
      `[Worker] Completed job ${job.id} for alert ${result?.alertId || job.data?.alertId}`
    );
  });

  worker.on('failed', (job, error) => {
    const attemptsMade = job?.attemptsMade ?? 0;
    const maxAttempts = job?.opts?.attempts ?? 1;
    const willRetry = attemptsMade < maxAttempts;

    console.error(
      `[Worker] Failed job ${job?.id || 'unknown'} (attempt ${attemptsMade}/${maxAttempts}, ` +
        `${willRetry ? 'will retry with exponential backoff' : 'permanently failed'}): ` +
        `${error?.message || 'Unknown error'}`
    );
  });

  worker.on('error', (error) => {
    console.error('[Worker] Worker error:', error?.message || 'Unknown error');
  });

  let isShuttingDown = false;

  async function shutdown(signal) {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`[Worker] Received ${signal}. Shutting down gracefully...`);

    try {
      await worker.close();
      await closeRedisConnections();
      console.log('[Worker] Shutdown complete.');
      process.exit(0);
    } catch (error) {
      console.error('[Worker] Error during shutdown:', error?.message || 'Unknown error');
      process.exit(1);
    }
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  return worker;
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  startAlertNotificationWorker();
}
