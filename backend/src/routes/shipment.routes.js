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

const router = Router();

router.route('/').post(createShipment).get(getAllShipments);
router
  .route('/:id')
  .get(getShipmentById)
  .put(updateShipment)
  .delete(deleteShipment);

router
  .route('/:id/readings')
  .post(recordTemperatureReading)
  .get(getShipmentReadings);

export default router;
