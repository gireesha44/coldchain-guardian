import { Router } from 'express';
import {
  getCurrentUser,
  login,
  register,
  updateUserRole,
} from '../controllers/auth.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getCurrentUser);
router.patch('/users/:id/role', authenticate, authorizeRoles('ADMIN'), updateUserRole);

export default router;
