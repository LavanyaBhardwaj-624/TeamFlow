import express from 'express'

const routes = express.Router();

import createWorkspace from './create-workspace.controller.ts'
import { authenticate } from '../../middleware/authenticate.ts';
import getWorkspace from './get-workspace.controller.ts'
import getAllWorkspace from './list-workspaces.controller.ts';
import getAllWorkspaceMembers from './list-workspace-members.controller.ts'



routes.post("/workspace/create" , authenticate , createWorkspace)
routes.get("/workspace/get-workspace/:workspaceId" , authenticate , getWorkspace)
routes.get("/workspace/get-all-workspaces" , authenticate ,getAllWorkspace);
routes.get("/workspace/:workspaceId/get-all-members" , authenticate , getAllWorkspaceMembers);

export default routes;
