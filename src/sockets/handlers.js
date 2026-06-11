import prisma from "../utils/prisma.js";
import { createMessage, markAsDelivered, markAsRead } from "../services/messageService.js";

/**
 * Register all socket event handlers for a connected socket.
 * @param {import("socket.io").Server} io - The Socket.IO server instance.
 * @param {import("socket.io").Socket} socket - The connected socket.
 * @param {Map} onlineUsers - Map of userId -> Set of socketIds.
 */
const registerHandlers = (io, socket, onlineUsers) => {
  const userId = socket.userId;

  /**
   * message:send
   * Data: { conversationId, content }
   * Saves to DB, emits message:receive to all participants in the conversation.
   */
  socket.on("message:send", async (data, callback) => {
    try {
      const { conversationId, content } = data;

      if (!conversationId || !content) {
        if (callback) callback({ error: "conversationId and content are required" });
        return;
      }

      const message = await createMessage(userId, conversationId, content);

      // If it's the global chat, broadcast to everyone in the 'global' room
      if (conversationId === "global") {
        io.to("global").emit("message:receive", message);
      } else {
        // Get all participants in this 1-to-1 conversation
        const participants = await prisma.conversationParticipant.findMany({
          where: { conversationId },
          select: { userId: true },
        });

        // Emit to each participant's personal room
        participants.forEach((p) => {
          if (p.userId !== userId) {
            io.to(`user:${p.userId}`).emit("message:receive", message);
          }
        });
      }

      if (callback) callback({ message });
    } catch (error) {
      console.error("message:send error:", error.message);
      if (callback) callback({ error: error.message });
    }
  });

  /**
   * message:delivered
   * Data: { messageId }
   * Updates deliveredAt timestamp and notifies the sender.
   */
  socket.on("message:delivered", async (data) => {
    try {
      const { messageId } = data;

      if (!messageId) return;

      const message = await markAsDelivered(messageId);

      // Notify the original sender
      io.to(`user:${message.senderId}`).emit("message:delivered", {
        messageId: message.id,
        conversationId: message.conversationId,
        deliveredAt: message.deliveredAt,
      });
    } catch (error) {
      console.error("message:delivered error:", error.message);
    }
  });

  /**
   * message:read
   * Data: { conversationId }
   * Marks all unread messages in the conversation as read, notifies senders.
   */
  socket.on("message:read", async (data) => {
    try {
      const { conversationId } = data;

      if (!conversationId) return;

      await markAsRead(conversationId, userId);

      // Notify other participants that messages have been read
      const participants = await prisma.conversationParticipant.findMany({
        where: { conversationId },
        select: { userId: true },
      });

      participants.forEach((p) => {
        if (p.userId !== userId) {
          io.to(`user:${p.userId}`).emit("message:read", {
            conversationId,
            readBy: userId,
            readAt: new Date(),
          });
        }
      });
    } catch (error) {
      console.error("message:read error:", error.message);
    }
  });

  /**
   * typing:start
   * Data: { conversationId }
   * Forwards typing indicator to the other participant.
   */
  socket.on("typing:start", async (data) => {
    try {
      const { conversationId } = data;

      if (!conversationId) return;

      const participants = await prisma.conversationParticipant.findMany({
        where: { conversationId },
        select: { userId: true },
      });

      participants.forEach((p) => {
        if (p.userId !== userId) {
          io.to(`user:${p.userId}`).emit("typing:start", {
            conversationId,
            userId,
          });
        }
      });
    } catch (error) {
      console.error("typing:start error:", error.message);
    }
  });

  /**
   * typing:stop
   * Data: { conversationId }
   * Forwards typing stop indicator to the other participant.
   */
  socket.on("typing:stop", async (data) => {
    try {
      const { conversationId } = data;

      if (!conversationId) return;

      const participants = await prisma.conversationParticipant.findMany({
        where: { conversationId },
        select: { userId: true },
      });

      participants.forEach((p) => {
        if (p.userId !== userId) {
          io.to(`user:${p.userId}`).emit("typing:stop", {
            conversationId,
            userId,
          });
        }
      });
    } catch (error) {
      console.error("typing:stop error:", error.message);
    }
  });

  /**
   * disconnect
   * Sets the user offline, updates lastSeen, and notifies relevant users.
   */
  socket.on("disconnect", async () => {
    try {
      // Remove this socket from the user's set
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);

          // User has no more active connections — mark offline
          await prisma.user.update({
            where: { id: userId },
            data: {
              isOnline: false,
              lastSeen: new Date(),
            },
          });

          // Notify all users in the user's conversations
          const participations = await prisma.conversationParticipant.findMany({
            where: { userId },
            select: { conversationId: true },
          });

          const conversationIds = participations.map((p) => p.conversationId);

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
              io.to(`user:${p.userId}`).emit("user:offline", {
                userId,
                lastSeen: new Date(),
              });
            }
          });
        }
      }

      console.log(`Socket disconnected: ${socket.id} (user: ${userId})`);
    } catch (error) {
      console.error("disconnect error:", error.message);
    }
  });
};

export default registerHandlers;
