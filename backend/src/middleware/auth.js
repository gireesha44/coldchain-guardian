import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env.js';
import { createHttpError } from './errorHandler.js';
import User from '../models/User.js';

/**
 * Verifies the Bearer JWT from the Authorization header and attaches
 * a sanitized user object to req.user.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw createHttpError(401, 'Authentication required');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw createHttpError(401, 'Authentication required');
    }

    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret);

    if (!decoded?.sub) {
      throw createHttpError(401, 'Invalid authentication token');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw createHttpError(401, 'Invalid authentication token');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Restricts route access to users whose role is in allowedRoles.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      next(createHttpError(401, 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(createHttpError(403, 'Insufficient permissions for this action'));
      return;
    }

    next();
  };
}
