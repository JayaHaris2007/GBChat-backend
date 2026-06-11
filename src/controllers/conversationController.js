import {
  getUserConversations,
  createOrGetConversation,
} from "../services/conversationService.js";

/**
 * GET /api/conversations
 * Fetches all conversations for the authenticated user.
 */
export const getConversations = async (req, res, next) => {
  try {
    const userId = req.user.uid;
    const conversations = await getUserConversations(userId);

    return res.status(200).json({ conversations });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/conversations
 * Creates or returns an existing 1-to-1 conversation.
 * Body: { participantId }
 */
export const createConversation = async (req, res, next) => {
  try {
    const currentUserId = req.user.uid;
    const { participantId } = req.body;

    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const conversation = await createOrGetConversation(currentUserId, participantId);

    return res.status(201).json({ conversation });
  } catch (error) {
    next(error);
  }
};
