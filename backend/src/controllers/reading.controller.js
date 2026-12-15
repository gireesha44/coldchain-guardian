import {
  emitAlertNew,
  emitAlertUpdate,
  emitTemperatureUpdate,
  serializeAlertForEvent,
} from '../config/socket.js';
import { createHttpError } from '../middleware/errorHandler.js';
import Alert from '../models/Alert.js';
import Shipment from '../models/shipments.js';
import TemperatureReading from '../models/TemperatureReading.js';
import { enqueueAlertNotification } from '../queues/alertNotification.queue.js';
import {
  assertFiniteNumber,
  assertValidObjectId,
  ensurePlainObjectBody,
} from '../utils/validation.js';

const WARNING_EXCURSION_THRESHOLD_C = 2;

/**
 * Evaluates a temperature reading against a shipment's permitted [min, max] bounds.
 * Deviations within 2°C are marked WARNING; larger excursions are CRITICAL.
 */
function evaluateTemperatureRange(temperature, temperatureMin, temperatureMax) {
  if (temperature < temperatureMin) {
    const deviation = temperatureMin - temperature;
    return {
      isUnsafe: true,
      alertStatus: 'EXCURSION_LOW',
      alertType: 'LOW_TEMPERATURE',
      severity: deviation <= WARNING_EXCURSION_THRESHOLD_C ? 'WARNING' : 'CRITICAL',
      message: `Temperature ${temperature}°C is below minimum threshold (${temperatureMin}°C)`,
      allowedRange: { min: temperatureMin, max: temperatureMax },
    };
  }

  if (temperature > temperatureMax) {
    const deviation = temperature - temperatureMax;
    return {
      isUnsafe: true,
      alertStatus: 'EXCURSION_HIGH',
      alertType: 'HIGH_TEMPERATURE',
      severity: deviation <= WARNING_EXCURSION_THRESHOLD_C ? 'WARNING' : 'CRITICAL',
      message: `Temperature ${temperature}°C exceeds maximum threshold (${temperatureMax}°C)`,
      allowedRange: { min: temperatureMin, max: temperatureMax },
    };
  }

  return {
    isUnsafe: false,
    alertStatus: 'NORMAL',
    alertType: null,
    severity: 'SAFE',
    message: `Temperature ${temperature}°C is within safe range (${temperatureMin}°C to ${temperatureMax}°C)`,
    allowedRange: { min: temperatureMin, max: temperatureMax },
  };
}

/**
 * Creates an OPEN alert for an unsafe reading, or updates the existing OPEN alert
 * for the same shipment and alertType to avoid duplicate OPEN alerts.
 */
async function upsertOpenAlert({ shipmentId, readingId, temperature, evaluation }) {
  const existingOpenAlert = await Alert.findOne({
    shipment: shipmentId,
    alertType: evaluation.alertType,
    status: 'OPEN',
  });

  if (existingOpenAlert) {
    existingOpenAlert.temperatureReading = readingId;
    existingOpenAlert.observedTemperature = temperature;
    existingOpenAlert.severity = evaluation.severity;
    existingOpenAlert.message = evaluation.message;
    await existingOpenAlert.save();
    return { alertRecord: existingOpenAlert, created: false };
  }

  try {
    const createdAlert = await Alert.create({
      shipment: shipmentId,
      temperatureReading: readingId,
      alertType: evaluation.alertType,
      severity: evaluation.severity,
      message: evaluation.message,
      observedTemperature: temperature,
      status: 'OPEN',
    });
    return { alertRecord: createdAlert, created: true };
  } catch (error) {
    // Handle race condition if another concurrent request opened the same alert first
    if (error?.code === 11000) {
      const concurrentAlert = await Alert.findOne({
        shipment: shipmentId,
        alertType: evaluation.alertType,
        status: 'OPEN',
      });
      if (concurrentAlert) {
        return { alertRecord: concurrentAlert, created: false };
      }
    }
    throw error;
  }
}

function parseRecordedAt(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return new Date();
  }

  if (typeof rawValue !== 'string' && typeof rawValue !== 'number') {
    throw createHttpError(400, 'recordedAt must be a valid ISO date string or timestamp');
  }

  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(400, 'recordedAt must be a valid date');
  }

  return parsed;
}

/**
 * POST /api/shipments/:id/readings
 * Records a simulated/API-submitted temperature reading for a shipment,
 * evaluates threshold compliance, creates/updates an OPEN alert if unsafe,
 * updates shipment.currentTemperature, broadcasts Socket.IO updates, and
 * enqueues a background notification job for newly created unsafe alerts.
 */
export async function recordTemperatureReading(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    ensurePlainObjectBody(req.body);

    const { temperature, sensorId, recordedAt } = req.body;

    if (temperature === undefined || temperature === null) {
      throw createHttpError(400, 'temperature is required');
    }
    assertFiniteNumber(temperature, 'temperature');

    if (typeof sensorId !== 'string' || sensorId.trim() === '') {
      throw createHttpError(400, 'sensorId is required and must be a non-empty string');
    }

    const parsedRecordedAt = parseRecordedAt(recordedAt);

    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) {
      throw createHttpError(404, 'Shipment not found');
    }

    const evaluation = evaluateTemperatureRange(
      temperature,
      shipment.temperatureMin,
      shipment.temperatureMax
    );

    const reading = await TemperatureReading.create({
      shipment: shipment._id,
      temperature,
      sensorId: sensorId.trim(),
      recordedAt: parsedRecordedAt,
      isUnsafe: evaluation.isUnsafe,
      alertStatus: evaluation.alertStatus,
    });

    shipment.currentTemperature = temperature;
    await shipment.save();

    emitTemperatureUpdate({
      shipmentId: String(shipment._id),
      shipmentCode: shipment.shipmentId,
      currentTemperature: shipment.currentTemperature,
      temperatureMin: shipment.temperatureMin,
      temperatureMax: shipment.temperatureMax,
      reading: {
        _id: String(reading._id),
        shipment: String(reading.shipment),
        temperature: reading.temperature,
        sensorId: reading.sensorId,
        recordedAt: reading.recordedAt,
        isUnsafe: reading.isUnsafe,
        alertStatus: reading.alertStatus,
        isSimulated: true,
      },
      alertSummary: {
        isUnsafe: evaluation.isUnsafe,
        alertStatus: evaluation.alertStatus,
        severity: evaluation.severity,
        message: evaluation.message,
      },
      emittedAt: new Date().toISOString(),
    });

    let alertRecord = null;
    let alertCreated = false;
    let notificationJob = null;

    if (evaluation.isUnsafe) {
      const alertOutcome = await upsertOpenAlert({
        shipmentId: shipment._id,
        readingId: reading._id,
        temperature,
        evaluation,
      });
      alertRecord = alertOutcome.alertRecord;
      alertCreated = alertOutcome.created;

      const populatedAlert = await Alert.findById(alertRecord._id)
        .populate(
          'shipment',
          'shipmentId medicineName origin destination status temperatureMin temperatureMax currentTemperature'
        )
        .populate('temperatureReading', 'temperature sensorId recordedAt alertStatus');

      const serializedAlert = serializeAlertForEvent(populatedAlert || alertRecord);
      if (alertCreated) {
        emitAlertNew(serializedAlert);
        notificationJob = await enqueueAlertNotification(serializedAlert);
      } else {
        emitAlertUpdate(serializedAlert);
        notificationJob = {
          queued: false,
          reason: 'Existing OPEN alert updated; duplicate notification skipped',
        };
      }
    }

    res.status(201).json({
      status: 'ok',
      alert: {
        ...evaluation,
        alertCreated,
        alertRecordId: alertRecord?._id || null,
        notificationJob,
      },
      data: {
        reading,
        alertRecord,
        shipment: {
          _id: shipment._id,
          shipmentId: shipment.shipmentId,
          currentTemperature: shipment.currentTemperature,
          temperatureMin: shipment.temperatureMin,
          temperatureMax: shipment.temperatureMax,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/shipments/:id/readings
 * Retrieves chronological temperature reading history for a shipment.
 */
export async function getShipmentReadings(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) {
      throw createHttpError(404, 'Shipment not found');
    }

    const readings = await TemperatureReading.find({ shipment: shipment._id }).sort({
      recordedAt: -1,
      createdAt: -1,
    });

    const unsafeCount = readings.filter((item) => item.isUnsafe).length;

    res.status(200).json({
      status: 'ok',
      shipment: {
        _id: shipment._id,
        shipmentId: shipment.shipmentId,
        medicineName: shipment.medicineName,
        temperatureMin: shipment.temperatureMin,
        temperatureMax: shipment.temperatureMax,
        currentTemperature: shipment.currentTemperature,
      },
      count: readings.length,
      unsafeCount,
      data: readings,
    });
  } catch (error) {
    next(error);
  }
}
