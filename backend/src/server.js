import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import app from './app.js';
import connectDB from './config/db.js';
import { closeRedisConnections } from './config/redis.js';
import { initSocket } from './config/socket.js';
import { closeAlertNotificationQueue } from './queues/alertNotification.queue.js';

async function startServer() {
  try {
    if (!env.jwtSecret) {
      if (env.nodeEnv === 'production') {
        throw new Error('JWT_SECRET must be configured in production');
      }
      console.warn(
        '[Config] JWT_SECRET is not set; auth and protected endpoints will fail until JWT_SECRET is configured.'
      );
    }

    // Connect to MongoDB before starting HTTP and Socket.IO servers
    await connectDB();

    const httpServer = createServer(app);
    const io = initSocket(httpServer);

    httpServer.listen(env.port, () => {
      console.log(
        `ColdChain Guardian backend running in ${env.nodeEnv} mode on http://localhost:${env.port}`
      );
    });

    httpServer.on('error', (error) => {
      console.error('Failed to start backend server:', error.message);
      process.exit(1);
    });

    let isShuttingDown = false;

    async function shutdown(signal) {
      if (isShuttingDown) {
        return;
      }
      isShuttingDown = true;
      console.log(`[Server] Received ${signal}. Closing connections gracefully...`);

      try {
        await new Promise((resolve) => io.close(() => resolve()));
        await closeAlertNotificationQueue();
        await closeRedisConnections();
        await mongoose.connection.close();
        console.log('[Server] Graceful shutdown complete.');
        process.exit(0);
      } catch (error) {
        console.error('[Server] Error during shutdown:', error?.message || 'Unknown error');
        process.exit(1);
      }
    }

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start backend server:', error.message);
    process.exit(1);
  }
}

startServer();
