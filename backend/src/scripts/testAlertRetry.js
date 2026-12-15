import { Job, Queue, QueueEvents } from 'bullmq';
import { env } from '../config/env.js';
import { createRedisConnection } from '../config/redis.js';
import {
  ALERT_NOTIFICATION_QUEUE,
  DEFAULT_JOB_OPTIONS,
} from '../queues/alertNotification.queue.js';

async function closeOwnedConnection(client) {
  if (!client) return;
  try {
    if (client.status !== 'end') {
      await client.quit();
    }
  } catch {
    client.disconnect();
  }
}

async function runRetryFailureTest() {
  if (process.env.NODE_ENV !== 'development') {
    console.error(
      `[RetryTest] Refusing to run outside development mode (NODE_ENV="${process.env.NODE_ENV || 'unset'}").`
    );
    process.exit(1);
  }

  if (!env.redisUrl) {
    console.error('[RetryTest] REDIS_URL is not configured in backend/.env.');
    process.exit(1);
  }

  const queueConnection = createRedisConnection({ forWorker: false });
  const queue = new Queue(ALERT_NOTIFICATION_QUEUE, {
    connection: queueConnection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });

  const queueEventsConnection = createRedisConnection({ forWorker: true });
  const queueEvents = new QueueEvents(ALERT_NOTIFICATION_QUEUE, {
    connection: queueEventsConnection,
  });

  const testJobId = `dev-retry-test-${Date.now()}`;
  const attemptTimestamps = [];

  const handleActive = ({ jobId }) => {
    if (jobId !== testJobId) return;
    const now = Date.now();
    const prev = attemptTimestamps[attemptTimestamps.length - 1];
    const deltaText = prev
      ? ` (+${((now - prev) / 1000).toFixed(2)}s)`
      : ' (initial attempt)';
    attemptTimestamps.push(now);
    console.log(`[RetryTest] Attempt ${attemptTimestamps.length} started${deltaText}`);
  };

  const handleFailed = ({ jobId, failedReason }) => {
    if (jobId !== testJobId) return;
    console.log(`[RetryTest] QueueEvents failed notification: ${failedReason}`);
  };

  queueEvents.on('active', handleActive);
  queueEvents.on('failed', handleFailed);

  try {
    await queue.waitUntilReady();
    await queueEvents.waitUntilReady();

    console.log(
      `[RetryTest] Enqueueing isolated test job "${testJobId}" with simulateFailure=true...`
    );
    console.log(
      '[RetryTest] Ensure the worker is running (`npm run worker`) in another terminal.'
    );

    const job = await queue.add(
      'send-alert-notification',
      {
        alertId: `dev-test-alert-${Date.now()}`,
        shipmentId: 'dev-test-shipment',
        shipmentCode: 'DEV-RETRY-TEST',
        medicineName: 'Simulated Test Batch',
        alertType: 'HIGH_TEMPERATURE',
        severity: 'CRITICAL',
        observedTemperature: 14.5,
        message: '[DEV TEST] Intentional failure to verify BullMQ exponential backoff',
        createdAt: new Date().toISOString(),
        simulated: true,
        isDevTest: true,
        simulateFailure: true,
      },
      { jobId: testJobId }
    );

    try {
      await job.waitUntilFinished(queueEvents, 45000);
    } catch {
      // Expected once all 4 attempts fail (or timeout if worker is not running)
    }

    const finishedJob = await Job.fromId(queue, testJobId);
    const finalState = finishedJob ? await finishedJob.getState() : 'missing';
    const expectedAttempts = finishedJob?.opts?.attempts ?? DEFAULT_JOB_OPTIONS.attempts;

    console.log('[RetryTest] Verification Summary:');
    console.log(`  - Job ID:        ${testJobId}`);
    console.log(`  - Final State:   ${finalState}`);
    console.log(
      `  - Attempts Made: ${finishedJob?.attemptsMade ?? 0} / ${expectedAttempts}`
    );
    console.log(`  - Backoff:       ${JSON.stringify(finishedJob?.opts?.backoff || {})}`);
    console.log(`  - Failed Reason: ${finishedJob?.failedReason || 'none'}`);

    if (finalState !== 'failed' || finishedJob?.attemptsMade !== expectedAttempts) {
      console.error(
        '[RetryTest] Verification failed: job did not reach final failed state after all attempts.'
      );
      process.exitCode = 1;
    }

    if (finishedJob) {
      await finishedJob.remove();
      console.log(`[RetryTest] Cleaned up temporary test job "${testJobId}" from Redis.`);
    }
  } finally {
    queueEvents.off('active', handleActive);
    queueEvents.off('failed', handleFailed);
    await queueEvents.close();
    await queue.close();
    await closeOwnedConnection(queueEventsConnection);
    await closeOwnedConnection(queueConnection);
  }
}

runRetryFailureTest().catch((error) => {
  console.error('[RetryTest] Unexpected error:', error?.message || 'Unknown error');
  process.exit(1);
});
