/**
 * Creates an Error object with an explicit HTTP status code.
 */
export function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Catches requests that do not match any registered route and forwards
 * a structured 404 error to the centralized error handler.
 */
export function notFoundHandler(req, _res, next) {
  next(createHttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Normalizes known Express/Mongoose/MongoDB/JWT errors into safe HTTP responses
 * without leaking stack traces, database names, or credentials.
 */
function normalizeError(err) {
  if (err?.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    return {
      statusCode: 409,
      message: `A record with this ${duplicateField} already exists`,
    };
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {})
      .map((item) => item.message)
      .filter(Boolean);
    return {
      statusCode: 400,
      message: details.length > 0 ? details.join('; ') : 'Validation failed',
    };
  }

  if (err?.name === 'CastError') {
    return {
      statusCode: 400,
      message: `Invalid value for ${err.path || 'parameter'}`,
    };
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return {
      statusCode: 401,
      message: 'Invalid or expired authentication token',
    };
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: 400,
      message: 'Invalid JSON request body',
    };
  }

  const statusCode = err?.statusCode || err?.status || 500;
  return {
    statusCode,
    message:
      statusCode >= 500
        ? 'Internal server error'
        : err?.message || 'Request failed',
  };
}

/**
 * Centralized Express error-handling middleware.
 */
export function errorHandler(err, _req, res, _next) {
  const { statusCode, message } = normalizeError(err);

  if (statusCode >= 500) {
    console.error('[Server Error]', err?.message || 'Unexpected error');
  }

  res.status(statusCode).json({
    status: 'error',
    message,
    timestamp: new Date().toISOString(),
  });
}
