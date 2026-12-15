import {
  emitShipmentUpdate,
  serializeShipmentForEvent,
} from '../config/socket.js';
import { createHttpError } from '../middleware/errorHandler.js';
import Shipment from '../models/shipments.js';
import {
  assertFiniteNumber,
  assertValidObjectId,
  ensurePlainObjectBody,
} from '../utils/validation.js';

const ALLOWED_FIELDS = [
  'shipmentId',
  'medicineName',
  'origin',
  'destination',
  'status',
  'temperatureMin',
  'temperatureMax',
  'currentTemperature',
  'expectedDelivery',
];

const REQUIRED_CREATE_FIELDS = [
  'shipmentId',
  'medicineName',
  'origin',
  'destination',
  'temperatureMin',
  'temperatureMax',
  'expectedDelivery',
];

function pickShipmentFields(body) {
  const payload = {};
  for (const field of ALLOWED_FIELDS) {
    if (Object.hasOwn(body, field) && body[field] !== undefined) {
      payload[field] = body[field];
    }
  }
  return payload;
}

function validateTemperatureFields(data) {
  if (data.temperatureMin !== undefined) {
    assertFiniteNumber(data.temperatureMin, 'temperatureMin');
  }
  if (data.temperatureMax !== undefined) {
    assertFiniteNumber(data.temperatureMax, 'temperatureMax');
  }
  if (data.currentTemperature !== undefined && data.currentTemperature !== null) {
    assertFiniteNumber(data.currentTemperature, 'currentTemperature');
  }
  if (
    data.temperatureMin !== undefined &&
    data.temperatureMax !== undefined &&
    data.temperatureMin > data.temperatureMax
  ) {
    throw createHttpError(400, 'temperatureMin cannot exceed temperatureMax');
  }
}

/**
 * POST /api/shipments
 * Creates a new cold-chain shipment record and broadcasts shipment:update.
 */
export async function createShipment(req, res, next) {
  try {
    ensurePlainObjectBody(req.body);
    const payload = pickShipmentFields(req.body);

    const missingFields = REQUIRED_CREATE_FIELDS.filter(
      (field) =>
        payload[field] === undefined ||
        payload[field] === null ||
        (typeof payload[field] === 'string' && payload[field].trim() === '')
    );

    if (missingFields.length > 0) {
      throw createHttpError(
        400,
        `Missing required fields: ${missingFields.join(', ')}`
      );
    }

    validateTemperatureFields(payload);

    const shipment = await Shipment.create(payload);

    emitShipmentUpdate({
      action: 'created',
      shipment: serializeShipmentForEvent(shipment),
    });

    res.status(201).json({
      status: 'ok',
      data: shipment,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/shipments
 * Lists all shipments sorted newest-first.
 */
export async function getAllShipments(_req, res, next) {
  try {
    const shipments = await Shipment.find().sort({ createdAt: -1 });

    res.status(200).json({
      status: 'ok',
      count: shipments.length,
      data: shipments,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/shipments/:id
 * Retrieves a single shipment by its MongoDB ObjectId.
 */
export async function getShipmentById(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) {
      throw createHttpError(404, 'Shipment not found');
    }

    res.status(200).json({
      status: 'ok',
      data: shipment,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/shipments/:id
 * Updates an existing shipment, validates combined temperature bounds,
 * and broadcasts shipment:update.
 */
export async function updateShipment(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    ensurePlainObjectBody(req.body);

    const updates = pickShipmentFields(req.body);
    if (Object.keys(updates).length === 0) {
      throw createHttpError(
        400,
        'At least one valid shipment field must be provided for update'
      );
    }

    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) {
      throw createHttpError(404, 'Shipment not found');
    }

    Object.assign(shipment, updates);
    validateTemperatureFields({
      temperatureMin: shipment.temperatureMin,
      temperatureMax: shipment.temperatureMax,
      currentTemperature: shipment.currentTemperature,
    });

    const updatedShipment = await shipment.save();

    emitShipmentUpdate({
      action: 'updated',
      shipment: serializeShipmentForEvent(updatedShipment),
    });

    res.status(200).json({
      status: 'ok',
      data: updatedShipment,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/shipments/:id
 * Deletes a shipment by its MongoDB ObjectId and broadcasts shipment:update.
 */
export async function deleteShipment(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const deletedShipment = await Shipment.findByIdAndDelete(req.params.id);
    if (!deletedShipment) {
      throw createHttpError(404, 'Shipment not found');
    }

    emitShipmentUpdate({
      action: 'deleted',
      shipmentId: String(deletedShipment._id),
    });

    res.status(200).json({
      status: 'ok',
      message: 'Shipment deleted successfully',
      data: deletedShipment,
    });
  } catch (error) {
    next(error);
  }
}
