import { Router } from "express";
import authMiddleware from "../middleware/auth.js";
import {
  getConversationMessages,
  sendMessage,
} from "../controllers/messageController.js";

const router = Router();

router.get("/:conversationId", authMiddleware, getConversationMessages);
router.post("/", authMiddleware, sendMessage);

export default router;
