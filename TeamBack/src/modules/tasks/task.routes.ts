import express from 'express';
import { authenticate } from '../../middleware/authenticate.ts';
import createTask from './create-task.controller.ts';
import UpdateTask from './update-task.controller.ts';
import UpdateTaskStatus from './update-task-status.controller.ts';
import DeleteTask from './delete-task.controller.ts';
import getTasksByWorkspace from './list-workspace-tasks.controller.ts';
import getTaskById from './get-task.controller.ts';
const router = express.Router();

router.post("/workspace/create" , authenticate , createTask);
router.patch("/:taskId/updatetask" , authenticate , UpdateTask);
router.patch("/:taskId/updateTaskStatus" , authenticate , UpdateTaskStatus);
router.delete("/:taskId/Delete" , authenticate , DeleteTask);
router.get("/:workspaceId/get-tasks" , authenticate , getTasksByWorkspace)
router.get("/:taskId" , authenticate , getTaskById );
export default router;
