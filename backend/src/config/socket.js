import { Server } from 'socket.io';
import { env } from './env.js';

let ioInstance = null;

/**
 * Attaches a single-instance Socket.IO server to the existing Node HTTP server.
 */
export function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
  });

  ioInstance.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id} (${reason})`);
    });

    socket.on('error', (error) => {
      console.error(`[Socket.IO] Socket error on ${socket.id}:`, error?.message || 'Unknown error');
    });
  });

  ioInstance.engine.on('connection_error', (error) => {
    console.error('[Socket.IO] Connection error:', error?.message || 'Unknown error');
  });

  return ioInstance;
}

/**
 * Produces a clean, non-sensitive shipment object for WebSocket broadcasts.
 */
export function serializeShipmentForEvent(shipment) {
  if (!shipment) return null;
  return {
    _id: String(shipment._id),
    shipmentId: shipment.shipmentId,
    medicineName: shipment.medicineName,
    origin: shipment.origin,
    destination: shipment.destination,
    status: shipment.status,
    temperatureMin: shipment.temperatureMin,
    temperatureMax: shipment.temperatureMax,
    currentTemperature: shipment.currentTemperature ?? null,
    expectedDelivery: shipment.expectedDelivery,
    createdAt: shipment.createdAt,
    updatedAt: shipment.updatedAt,
  };
}

/**
 * Produces a clean, non-sensitive alert object for WebSocket broadcasts.
 */
export function serializeAlertForEvent(alert) {
  if (!alert) return null;
  const shipmentObj =
    alert.shipment && typeof alert.shipment === 'object' && alert.shipment.shipmentId
      ? {
          _id: String(alert.shipment._id),
          shipmentId: alert.shipment.shipmentId,
          medicineName: alert.shipment.medicineName,
          origin: alert.shipment.origin,
          destination: alert.shipment.destination,
          status: alert.shipment.status,
          temperatureMin: alert.shipment.temperatureMin,
          temperatureMax: alert.shipment.temperatureMax,
          currentTemperature: alert.shipment.currentTemperature ?? null,
        }
      : alert.shipment
        ? String(alert.shipment)
        : null;

  const readingObj =
    alert.temperatureReading &&
    typeof alert.temperatureReading === 'object' &&
    alert.temperatureReading.sensorId
      ? {
          _id: String(alert.temperatureReading._id),
          temperature: alert.temperatureReading.temperature,
          sensorId: alert.temperatureReading.sensorId,
          recordedAt: alert.temperatureReading.recordedAt,
          alertStatus: alert.temperatureReading.alertStatus,
        }
      : alert.temperatureReading
        ? String(alert.temperatureReading)
        : null;

  return {
    _id: String(alert._id),
    shipment: shipmentObj,
    temperatureReading: readingObj,
    alertType: alert.alertType,
    severity: alert.severity,
    message: alert.message,
    observedTemperature: alert.observedTemperature,
    status: alert.status,
    acknowledgedAt: alert.acknowledgedAt ?? null,
    resolvedAt: alert.resolvedAt ?? null,
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
  };
}

function safeEmit(eventName, payload) {
  if (!ioInstance) {
    return;
  }
  ioInstance.emit(eventName, payload);
}

export function emitTemperatureUpdate(payload) {
  safeEmit('temperature:update', payload);
}

export function emitAlertNew(alertPayload) {
  safeEmit('alert:new', alertPayload);
}

export function emitAlertUpdate(alertPayload) {
  safeEmit('alert:update', alertPayload);
}

export function emitShipmentUpdate(payload) {
  safeEmit('shipment:update', payload);
}
