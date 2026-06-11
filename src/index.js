import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "http";
import initializeSocket from "./sockets/index.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();
const httpServer = createServer(app);

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);

// Global error handler
app.use(errorHandler);

import prisma from "./utils/prisma.js";

// Initialize Socket.IO
const io = initializeSocket(httpServer);
app.set("io", io);

// Start server
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, async () => {
  console.log(`GBChat server running on port ${PORT}`);

  // Seed Global Chat
  try {
    const globalChat = await prisma.conversation.upsert({
      where: { id: "global" },
      update: { isGlobal: true, name: "Public Global Chat" },
      create: { id: "global", isGlobal: true, name: "Public Global Chat" },
    });
    console.log("Global chat ready:", globalChat.id);
  } catch (error) {
    console.log("Skipping global chat seed (Database not connected yet)");
  }
});

export default app;
