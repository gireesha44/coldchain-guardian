import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve backend/.env explicitly so it loads regardless of current working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsedPort = Number.parseInt(process.env.PORT ?? '5000', 10);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.isNaN(parsedPort) ? 5000 : parsedPort,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  redisUrl: process.env.REDIS_URL || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
};

/**
 * Returns JWT_SECRET from environment variables or throws an explicit error.
 * Never falls back to a hardcoded secret.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET || env.jwtSecret;
  if (!secret || typeof secret !== 'string' || secret.trim() === '') {
    const error = new Error('Authentication service is not configured');
    error.statusCode = 500;
    console.error('[Auth] Missing JWT_SECRET environment variable.');
    throw error;
  }
  return secret;
}
