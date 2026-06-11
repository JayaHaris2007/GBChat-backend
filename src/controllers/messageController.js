import { getMessages, createMessage } from "../services/messageService.js";

/**
 * GET /api/messages/:conversationId
 * Fetches paginated messages. Query params: cursor, limit.
 */
export const getConversationMessages = async (req, res, next) => {
  try {
    const userId = req.user.uid;
    const { conversationId } = req.params;
    const { cursor, limit } = req.query;

    const result = await getMessages(conversationId, userId, { cursor, limit });

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/messages
 * Creates a new message. Body: { conversationId, content }
 * Also emits the message via Socket.IO to the recipient.
 */
export const sendMessage = async (req, res, next) => {
  try {
    const senderId = req.user.uid;
    const { conversationId, content } = req.body;

    if (!conversationId) {
      return res.status(400).json({ error: "conversationId is required" });
    }

    if (!content) {
      return res.status(400).json({ error: "content is required" });
    }

    const message = await createMessage(senderId, conversationId, content);

    // Emit via Socket.IO if available
    const io = req.app.get("io");
    if (io) {
      io.to(`conversation:${conversationId}`).emit("message:receive", message);
    }

    return res.status(201).json({ message });
  } catch (error) {
    next(error);
  }
};
