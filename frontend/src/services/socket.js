import { io } from 'socket.io-client';

const SOCKET_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

/**
 * Creates a Socket.IO client configured for automatic reconnection.
 * Uses autoConnect: false so React effects control connection lifecycle cleanly.
 */
export function createDashboardSocket() {
  return io(SOCKET_BASE_URL || undefined, {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });
}
