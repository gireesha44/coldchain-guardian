import {
  emitAlertUpdate,
  serializeAlertForEvent,
} from '../config/socket.js';
import { createHttpError } from '../middleware/errorHandler.js';
import Alert from '../models/Alert.js';
import { assertValidObjectId } from '../utils/validation.js';

const VALID_ALERT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'];

function populateAlertQuery(query) {
  return query
    .populate(
      'shipment',
      'shipmentId medicineName origin destination status temperatureMin temperatureMax currentTemperature'
    )
    .populate('temperatureReading', 'temperature sensorId recordedAt alertStatus');
}

/**
 * GET /api/alerts
 * Retrieves alerts, with optional ?status=OPEN|ACKNOWLEDGED|RESOLVED filtering.
 */
export async function getAllAlerts(req, res, next) {
  try {
    const filter = {};

    if (req.query.status !== undefined) {
      const normalizedStatus = String(req.query.status).trim().toUpperCase();
      if (!VALID_ALERT_STATUSES.includes(normalizedStatus)) {
        throw createHttpError(
          400,
          `Invalid status filter. Allowed values: ${VALID_ALERT_STATUSES.join(', ')}`
        );
      }
      filter.status = normalizedStatus;
    }

    const alerts = await populateAlertQuery(
      Alert.find(filter).sort({ createdAt: -1 })
    );

    res.status(200).json({
      status: 'ok',
      count: alerts.length,
      data: alerts,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/alerts/:id
 * Retrieves a single alert by MongoDB ObjectId.
 */
export async function getAlertById(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'alert ID');

    const alert = await populateAlertQuery(Alert.findById(req.params.id));
    if (!alert) {
      throw createHttpError(404, 'Alert not found');
    }

    res.status(200).json({
      status: 'ok',
      data: alert,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/alerts/:id/acknowledge
 * Transitions an OPEN alert to ACKNOWLEDGED and broadcasts alert:update.
 */
export async function acknowledgeAlert(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'alert ID');

    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      throw createHttpError(404, 'Alert not found');
    }

    if (alert.status === 'RESOLVED') {
      throw createHttpError(400, 'Resolved alerts cannot be acknowledged');
    }

    let message = 'Alert is already acknowledged';
    let changed = false;
    if (alert.status === 'OPEN') {
      alert.status = 'ACKNOWLEDGED';
      alert.acknowledgedAt = new Date();
      await alert.save();
      message = 'Alert acknowledged successfully';
      changed = true;
    }

    const populatedAlert = await populateAlertQuery(Alert.findById(alert._id));

    if (changed) {
      emitAlertUpdate(serializeAlertForEvent(populatedAlert));
    }

    res.status(200).json({
      status: 'ok',
      message,
      data: populatedAlert,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/alerts/:id/resolve
 * Transitions an OPEN or ACKNOWLEDGED alert to RESOLVED and broadcasts alert:update.
 */
export async function resolveAlert(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'alert ID');

    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      throw createHttpError(404, 'Alert not found');
    }

    let message = 'Alert is already resolved';
    let changed = false;
    if (alert.status !== 'RESOLVED') {
      alert.status = 'RESOLVED';
      alert.resolvedAt = new Date();
      await alert.save();
      message = 'Alert resolved successfully';
      changed = true;
    }

    const populatedAlert = await populateAlertQuery(Alert.findById(alert._id));

    if (changed) {
      emitAlertUpdate(serializeAlertForEvent(populatedAlert));
    }

    res.status(200).json({
      status: 'ok',
      message,
      data: populatedAlert,
    });
  } catch (error) {
    next(error);
  }
}
