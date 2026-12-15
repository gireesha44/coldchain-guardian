import { Router } from 'express';
import {
  acknowledgeAlert,
  getAlertById,
  getAllAlerts,
  resolveAlert,
} from '../controllers/alert.controller.js';

const router = Router();

router.get('/', getAllAlerts);
router.get('/:id', getAlertById);
router.patch('/:id/acknowledge', acknowledgeAlert);
router.patch('/:id/resolve', resolveAlert);

export default router;
