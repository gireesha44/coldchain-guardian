import { Router } from 'express';
import {
  acknowledgeAlert,
  getAlertById,
  getAllAlerts,
  resolveAlert,
} from '../controllers/alert.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'OPERATOR', 'VIEWER'), getAllAlerts);
router.get('/:id', authorizeRoles('ADMIN', 'OPERATOR', 'VIEWER'), getAlertById);
router.patch('/:id/acknowledge', authorizeRoles('ADMIN', 'OPERATOR'), acknowledgeAlert);
router.patch('/:id/resolve', authorizeRoles('ADMIN', 'OPERATOR'), resolveAlert);

export default router;
