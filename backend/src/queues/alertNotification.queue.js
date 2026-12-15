import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { createRedisConnection } from '../config/redis.js';

export const ALERT_NOTIFICATION_QUEUE = 'alert-notifications';

export const DEFAULT_JOB_OPTIONS = {
  attempts: 4,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: {
    count: 100,
  },
  removeOnFail: {
    count: 200,
  },
};

let alertQueue = null;

/**
 * Lazily initializes and returns the BullMQ alert notification queue.
 * Returns null if REDIS_URL is not configured so the REST API stays resilient.
 */
export function getAlertNotificationQueue() {
  if (alertQueue) {
    return alertQueue;
  }

  if (!env.redisUrl) {
    console.warn('[Queue] REDIS_URL not set; alert notifications will not be queued.');
    return null;
  }

  const connection = createRedisConnection({ forWorker: false });
  alertQueue = new Queue(ALERT_NOTIFICATION_QUEUE, {
    connection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });

  alertQueue.on('error', (error) => {
    console.error('[Queue] BullMQ queue error:', error?.message || 'Unknown queue error');
  });

  return alertQueue;
}

/**
 * Enqueues a simulated notification job for a newly created unsafe temperature alert.
 * Uses a deterministic jobId per alert so duplicate jobs are not queued for the same alert.
 * Never throws to callers so API alert creation succeeds even if Redis/worker is delayed or offline.
 */
export async function enqueueAlertNotification(alertPayload) {
  if (!alertPayload?._id) {
    return { queued: false, reason: 'Missing alert ID' };
  }

  try {
    const queue = getAlertNotificationQueue();
    if (!queue) {
      return { queued: false, reason: 'Redis queue unavailable' };
    }

    const jobId = `alert-${alertPayload._id}`;
    const job = await queue.add(
      'send-alert-notification',
      {
        alertId: String(alertPayload._id),
        shipmentId: alertPayload.shipment?._id
          ? String(alertPayload.shipment._id)
          : String(alertPayload.shipment || ''),
        shipmentCode: alertPayload.shipment?.shipmentId || null,
        medicineName: alertPayload.shipment?.medicineName || null,
        alertType: alertPayload.alertType,
        severity: alertPayload.severity,
        observedTemperature: alertPayload.observedTemperature,
        message: alertPayload.message,
        createdAt: alertPayload.createdAt,
        simulated: true,
      },
      { jobId }
    );

    return {
      queued: true,
      jobId: job.id,
    };
  } catch (error) {
    console.error(
      `[Queue] Failed to enqueue notification for alert ${alertPayload._id}:`,
      error?.message || 'Unknown error'
    );
    return {
      queued: false,
      reason: 'Queue unavailable',
    };
  }
}

/**
 * Closes the BullMQ Queue instance cleanly on server shutdown.
 */
export async function closeAlertNotificationQueue() {
  if (!alertQueue) {
    return;
  }
  const queueToClose = alertQueue;
  alertQueue = null;
  await queueToClose.close();
}
