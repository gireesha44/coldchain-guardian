import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRouter from './routes/health.routes.js';

const app = express();

// Allow requests from the configured frontend origin
app.use(
  cors({
    origin: env.corsOrigin,
  })
);

// Parse incoming JSON request bodies
app.use(express.json());

// API routes
app.use('/api/health', healthRouter);

// Error handling middleware (must be registered after routes)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
