const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

/**
 * Fetches backend health status from GET /api/health.
 * Uses relative /api/health (handled by Vite's dev proxy) unless
 * VITE_API_BASE_URL is explicitly configured.
 */
export async function fetchBackendHealth(signal) {
  const endpoint = `${API_BASE_URL}/api/health`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    throw new Error(
      'Unable to reach the backend server. Ensure Express is running on port 5000.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Received invalid JSON from ${endpoint} (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(payload?.message || `Health check failed with HTTP ${response.status}.`);
  }

  return payload;
}
