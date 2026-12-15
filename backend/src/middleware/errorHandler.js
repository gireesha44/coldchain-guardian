/**
 * Catches requests that do not match any registered route and forwards
 * a structured 404 error to the centralized error handler.
 */
export function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Centralized Express error-handling middleware.
 * Ensures every error returns a consistent JSON payload without leaking
 * internal stack traces in production.
 */
export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    status: 'error',
    message:
      statusCode >= 500 && isProduction
        ? 'Internal server error'
        : err.message || 'Unexpected error',
    timestamp: new Date().toISOString(),
  });
}
