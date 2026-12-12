import express from "express"

const routes = express.Router()

import { postMessage } from "./post-message.controller.ts"
import { GetMessage  } from "./list-messages.controller.ts"
import { EditMessage } from "./edit-message.controller.ts"
import { DeleteMessage } from "./delete-message.controller.ts"
import { createTaskDraft } from "./create-task-draft.controller.ts"
import { authenticate } from "../../middleware/authenticate.ts"

routes.post("/:channelId/post" , authenticate , postMessage)
routes.get("/:channelId/get" , authenticate, GetMessage)
routes.patch("/:channelId/edit/:messageId" , authenticate , EditMessage)
routes.delete("/:channelId/delete/:messageId" , authenticate , DeleteMessage)
routes.post("/:channelId/:messageId/task-draft", authenticate, createTaskDraft)


export default routes
