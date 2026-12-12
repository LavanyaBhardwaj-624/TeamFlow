import express from 'express';
import { authenticate } from '../../middleware/authenticate.ts';
import { listMyWorkspaceInvitations, respondToWorkspaceInvitation, sendWorkspaceInvitation } from './workspace-invitation.controller.ts';
import WorkspaceInvitation from "./list-pending-invitations.controller.ts"
const router = express.Router();
router.get('/invitations', authenticate, listMyWorkspaceInvitations);
router.post('/workspaces/:workspaceId/sendinvitations', authenticate, sendWorkspaceInvitation);
router.post('/invitations/:invitationId/respond', authenticate, respondToWorkspaceInvitation);
router.get('/workspace/:workspaceId/invitations', authenticate, WorkspaceInvitation);
router.post('/workspace/:workspaceId/invitations' , authenticate , WorkspaceInvitation);

export default router;
