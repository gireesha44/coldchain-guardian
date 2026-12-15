import jwt from 'jsonwebtoken';
import { env, getJwtSecret } from '../config/env.js';
import { createHttpError } from '../middleware/errorHandler.js';
import User, { USER_ROLES } from '../models/User.js';
import {
  assertValidObjectId,
  ensurePlainObjectBody,
} from '../utils/validation.js';

function signAuthToken(user) {
  const secret = getJwtSecret();
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    secret,
    {
      expiresIn: env.jwtExpiresIn,
    }
  );
}

/**
 * POST /api/auth/register
 * Registers a new user. Always assigns role "VIEWER", ignoring any client-supplied role.
 */
export async function register(req, res, next) {
  try {
    ensurePlainObjectBody(req.body);

    const { name, email, password } = req.body;

    if (typeof name !== 'string' || name.trim().length < 2) {
      throw createHttpError(400, 'name is required and must be at least 2 characters');
    }

    if (typeof email !== 'string' || email.trim() === '') {
      throw createHttpError(400, 'email is required');
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      throw createHttpError(
        400,
        'password is required and must be between 8 and 128 characters'
      );
    }

    // Fail fast before writing to MongoDB if JWT_SECRET is not configured
    getJwtSecret();

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: 'VIEWER',
    });

    const token = signAuthToken(user);

    res.status(201).json({
      status: 'ok',
      token,
      data: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates a user by email and password and returns a JWT.
 */
export async function login(req, res, next) {
  try {
    ensurePlainObjectBody(req.body);

    const { email, password } = req.body;

    if (typeof email !== 'string' || email.trim() === '') {
      throw createHttpError(400, 'email is required');
    }

    if (typeof password !== 'string' || password.length === 0) {
      throw createHttpError(400, 'password is required');
    }

    getJwtSecret();

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      throw createHttpError(401, 'Invalid email or password');
    }

    const token = signAuthToken(user);

    res.status(200).json({
      status: 'ok',
      token,
      data: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile.
 */
export function getCurrentUser(req, res) {
  res.status(200).json({
    status: 'ok',
    data: req.user?.toJSON ? req.user.toJSON() : req.user,
  });
}

/**
 * PATCH /api/auth/users/:id/role
 * Allows an ADMIN to update an existing user's role.
 */
export async function updateUserRole(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'user ID');
    ensurePlainObjectBody(req.body);

    const { role } = req.body;
    if (typeof role !== 'string') {
      throw createHttpError(400, 'role is required');
    }

    const normalizedRole = role.trim().toUpperCase();
    if (!USER_ROLES.includes(normalizedRole)) {
      throw createHttpError(
        400,
        `Invalid role. Allowed values: ${USER_ROLES.join(', ')}`
      );
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    user.role = normalizedRole;
    await user.save();

    res.status(200).json({
      status: 'ok',
      message: 'User role updated successfully',
      data: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}
