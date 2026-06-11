import { Server } from "socket.io";
import admin from "../config/firebase.js";
import prisma from "../utils/prisma.js";
import registerHandlers from "./handlers.js";
import { getAuth } from "firebase-admin/auth";

/**
 * Initialize Socket.IO server with authentication middleware.
 * @param {import("http").Server} httpServer - The HTTP server instance.
 * @returns {import("socket.io").Server} The configured Socket.IO server.
 */
const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // Map of userId -> Set<socketId> for tracking multiple connections per user
  const onlineUsers = new Map();

  // Socket.IO authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication token is required"));
      }

      if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        return next(new Error("Server Firebase not configured"));
      }

      const decodedToken = await getAuth().verifyIdToken(token);
      socket.userId = decodedToken.uid;
      socket.userEmail = decodedToken.email;
      next();
    } catch (error) {
      console.error("Socket auth error:", error.message);
      next(new Error("Authentication failed"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    console.log(`Socket connected: ${socket.id} (user: ${userId})`);

    // Track the user's socket connections
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Join the user's personal room and the global chat room
    socket.join(`user:${userId}`);
    socket.join("global");

    // Mark the user as online in the database
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          isOnline: true,
          lastSeen: new Date(),
        },
      });

      // Notify conversation partners that this user is online
      const participations = await prisma.conversationParticipant.findMany({
        where: { userId },
        select: { conversationId: true },
      });

      const conversationIds = participations.map((p) => p.conversationId);

      if (conversationIds.length > 0) {
        const otherParticipants = await prisma.conversationParticipant.findMany({
          where: {
            conversationId: { in: conversationIds },
            userId: { not: userId },
          },
          select: { userId: true },
        });

        const notifiedUsers = new Set();
        otherParticipants.forEach((p) => {
          if (!notifiedUsers.has(p.userId)) {
            notifiedUsers.add(p.userId);
            io.to(`user:${p.userId}`).emit("user:online", { userId });
          }
        });
      }
    } catch (error) {
      console.error("Connection setup error:", error.message);
    }

    // Register all event handlers
    registerHandlers(io, socket, onlineUsers);
  });

  return io;
};

export default initializeSocket;
