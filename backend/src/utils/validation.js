import mongoose from 'mongoose';
import { createHttpError } from '../middleware/errorHandler.js';

/**
 * Ensures the parsed request body is a plain JSON object.
 */
export function ensurePlainObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Request body must be a JSON object');
  }
}

/**
 * Validates that a route parameter is a valid MongoDB ObjectId.
 */
export function assertValidObjectId(id, label = 'shipment ID') {
  if (!mongoose.isValidObjectId(id)) {
    throw createHttpError(400, `Invalid ${label} format`);
  }
}

/**
 * Ensures a numeric value is a finite JavaScript number (rejects strings, NaN, Infinity).
 */
export function assertFiniteNumber(value, fieldName) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw createHttpError(400, `${fieldName} must be a valid finite number`);
  }
}
