import { Router } from 'express';
import {
  getShipmentReadings,
  recordTemperatureReading,
} from '../controllers/reading.controller.js';
import {
  createShipment,
  deleteShipment,
  getAllShipments,
  getShipmentById,
  updateShipment,
} from '../controllers/shipment.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router
  .route('/')
  .get(authorizeRoles('ADMIN', 'OPERATOR', 'VIEWER'), getAllShipments)
  .post(authorizeRoles('ADMIN', 'OPERATOR'), createShipment);

router
  .route('/:id')
  .get(authorizeRoles('ADMIN', 'OPERATOR', 'VIEWER'), getShipmentById)
  .put(authorizeRoles('ADMIN', 'OPERATOR'), updateShipment)
  .delete(authorizeRoles('ADMIN'), deleteShipment);

router
  .route('/:id/readings')
  .get(authorizeRoles('ADMIN', 'OPERATOR', 'VIEWER'), getShipmentReadings)
  .post(authorizeRoles('ADMIN', 'OPERATOR'), recordTemperatureReading);

export default router;
