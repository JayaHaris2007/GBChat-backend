import { Router } from "express";
import authMiddleware from "../middleware/auth.js";
import {
  getConversations,
  createConversation,
} from "../controllers/conversationController.js";

const router = Router();

router.get("/", authMiddleware, getConversations);
router.post("/", authMiddleware, createConversation);

export default router;
