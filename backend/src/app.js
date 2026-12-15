import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import alertRouter from './routes/alert.routes.js';
import authRouter from './routes/auth.routes.js';
import healthRouter from './routes/health.routes.js';
import shipmentRouter from './routes/shipment.routes.js';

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
app.use('/api/auth', authRouter);
app.use('/api/shipments', shipmentRouter);
app.use('/api/alerts', alertRouter);

// Error handling middleware (must be registered after routes)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
