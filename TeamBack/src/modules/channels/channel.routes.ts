import express from "express"
const routes = express.Router();

import createchannels  from "./create-channel.controller.ts"
import { editChannel } from "./update-channel.controller.ts"
import { authenticate } from "../../middleware/authenticate.ts"

// list channels

import {ListChannel , GetMember , GetJoinRequest} from 
"./list-channels.controller.ts"



import {Joinpublic, respondToJoin , Joinprivate , AddDirectly} from
 "./channel-membership.controller.ts"


import { DelelteChannel, removeMember, memberleave } from "./delete-channel.controller.ts";

import { TransferOwnership } from "./transfer-ownership.controller.ts";


routes.post("/:workspaceId/create" , authenticate , createchannels)
routes.patch("/:channelId/edit" , authenticate , editChannel)


routes.get("/:workspaceId/list" , authenticate, ListChannel);
routes.get("/:channelId/member" , authenticate , GetMember)
routes.get("/request" , authenticate , GetJoinRequest)

routes.post("/:channelId/public/join" , authenticate , Joinpublic)
routes.post("/:channelId/private/join/request" , authenticate , Joinprivate)
routes.post("/private/:requestId/response" , authenticate , respondToJoin)
routes.post("/:channelId/direct/add" , authenticate , AddDirectly)

routes.delete("/:channelId/delete" , authenticate , DelelteChannel)
routes.delete("/:channelId/remove/:memberId" , authenticate , removeMember)
routes.delete("/:channelId/leave" , authenticate , memberleave)

routes.post("/:channelId/transfer/owner/:memberId" , authenticate , TransferOwnership)

export default routes