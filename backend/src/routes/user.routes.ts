import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { jwtMiddleware } from '../middleware/jwtMiddleware.js';
import {
  register,
  logon,
  logoff,
  me,
  socketToken,
} from '../controllers/user.controller.js';

const router = Router();

router.post('/register', asyncHandler(register));
router.post('/logon', asyncHandler(logon));
router.post('/logoff', jwtMiddleware, logoff);

router.get('/me', jwtMiddleware, asyncHandler(me));
router.get('/socket-token', jwtMiddleware, socketToken);

export default router;
