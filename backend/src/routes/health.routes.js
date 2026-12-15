import { Router } from 'express';
import { env } from '../config/env.js';

const router = Router();

/**
 * Health check endpoint used by the frontend and monitoring tools
 * to confirm the API server is running and responsive.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'coldchain-guardian-backend',
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

export default router;
