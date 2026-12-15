import { clearStoredAuth, getStoredToken } from '../utils/authStorage';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

let unauthorizedCallback = null;

/**
 * Registers a callback invoked whenever a protected API call returns HTTP 401.
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedCallback = handler;
}

async function requestJson(path, options = {}) {
  const { skipAuth = false, headers: customHeaders, ...fetchOptions } = options;
  const endpoint = `${API_BASE_URL}${path}`;
  const token = skipAuth ? '' : getStoredToken();

  let response;
  try {
    response = await fetch(endpoint, {
      ...fetchOptions,
      headers: {
        Accept: 'application/json',
        ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(customHeaders || {}),
      },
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

  if (response.status === 401 && !skipAuth) {
    clearStoredAuth();
    if (typeof unauthorizedCallback === 'function') {
      unauthorizedCallback(payload?.message || 'Session expired. Please sign in again.');
    }
  }

  if (!response.ok) {
    throw new Error(payload?.message || `Request failed with HTTP ${response.status}.`);
  }

  return payload;
}

/**
 * Fetches public backend health status from GET /api/health.
 */
export function fetchBackendHealth(signal) {
  return requestJson('/api/health', { method: 'GET', signal, skipAuth: true });
}

/**
 * Registers a new VIEWER account via POST /api/auth/register.
 */
export function registerUser(credentials) {
  return requestJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
    skipAuth: true,
  });
}

/**
 * Logs in a user via POST /api/auth/login.
 */
export function loginUser(credentials) {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
    skipAuth: true,
  });
}

/**
 * Verifies the stored JWT and returns the current user via GET /api/auth/me.
 */
export function fetchCurrentUser(signal) {
  return requestJson('/api/auth/me', { method: 'GET', signal });
}

/**
 * Updates another user's role via PATCH /api/auth/users/:id/role (ADMIN only).
 */
export function updateUserRole(userId, role) {
  return requestJson(`/api/auth/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

/**
 * Fetches all shipments from GET /api/shipments.
 */
export function fetchShipments(signal) {
  return requestJson('/api/shipments', { method: 'GET', signal });
}

/**
 * Creates a new shipment via POST /api/shipments.
 */
export function createShipment(shipmentPayload) {
  return requestJson('/api/shipments', {
    method: 'POST',
    body: JSON.stringify(shipmentPayload),
  });
}

/**
 * Updates an existing shipment via PUT /api/shipments/:id.
 */
export function updateShipment(shipmentId, shipmentPayload) {
  return requestJson(`/api/shipments/${shipmentId}`, {
    method: 'PUT',
    body: JSON.stringify(shipmentPayload),
  });
}

/**
 * Deletes a shipment via DELETE /api/shipments/:id (ADMIN only).
 */
export function deleteShipment(shipmentId) {
  return requestJson(`/api/shipments/${shipmentId}`, {
    method: 'DELETE',
  });
}

/**
 * Fetches temperature reading history for a shipment via GET /api/shipments/:id/readings.
 */
export function fetchShipmentReadings(shipmentId, signal) {
  return requestJson(`/api/shipments/${shipmentId}/readings`, {
    method: 'GET',
    signal,
  });
}

/**
 * Submits a simulated/API-submitted reading via POST /api/shipments/:id/readings.
 */
export function recordShipmentReading(shipmentId, readingPayload) {
  return requestJson(`/api/shipments/${shipmentId}/readings`, {
    method: 'POST',
    body: JSON.stringify(readingPayload),
  });
}

/**
 * Fetches alerts from GET /api/alerts, with optional status query parameter.
 */
export function fetchAlerts(status, signal) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return requestJson(`/api/alerts${query}`, { method: 'GET', signal });
}

/**
 * Acknowledges an OPEN alert via PATCH /api/alerts/:id/acknowledge.
 */
export function acknowledgeAlert(alertId) {
  return requestJson(`/api/alerts/${alertId}/acknowledge`, {
    method: 'PATCH',
  });
}

/**
 * Resolves an alert via PATCH /api/alerts/:id/resolve.
 */
export function resolveAlert(alertId) {
  return requestJson(`/api/alerts/${alertId}/resolve`, {
    method: 'PATCH',
  });
}
