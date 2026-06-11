import { Router } from "express";
import authMiddleware from "../middleware/auth.js";
import { search } from "../controllers/userController.js";

const router = Router();

router.get("/search", authMiddleware, search);

export default router;
