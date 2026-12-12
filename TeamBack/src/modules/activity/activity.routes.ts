
import express from 'express';

const router = express.Router();

import getActivitiesByWorkspace from './workspace-activity.controller.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import getUserActivity from './user-activity.controller.ts';

router.get("/user" , authenticate , getUserActivity);
router.get("/:workspaceId" , authenticate , getActivitiesByWorkspace);
export default router
