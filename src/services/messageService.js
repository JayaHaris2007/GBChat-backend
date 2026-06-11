import prisma from "../utils/prisma.js";

/**
 * Get paginated messages for a conversation using cursor-based pagination.
 * @param {string} conversationId - The conversation ID.
 * @param {string} userId - The authenticated user's ID (to verify participation).
 * @param {object} options - Pagination options { cursor, limit }.
 * @returns {object} { messages, nextCursor }
 */
export const getMessages = async (conversationId, userId, { cursor, limit = 50 }) => {
  // Verify the user is a participant in this conversation (skip for global)
  if (conversationId !== "global") {
    const participant = await prisma.conversationParticipant.findUnique({
      where: {
        userId_conversationId: {
          userId,
          conversationId,
        },
      },
    });

    if (!participant) {
      throw Object.assign(new Error("You are not a participant in this conversation"), { statusCode: 403 });
    }
  }

  const take = Math.min(parseInt(limit, 10) || 50, 100);

  const queryOptions = {
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: take + 1, // Fetch one extra to determine if there's a next page
    include: {
      sender: {
        select: {
          id: true,
          username: true,
          profilePicture: true,
        },
      },
    },
  };

  if (cursor) {
    queryOptions.where = {
      ...queryOptions.where,
      createdAt: {
        lt: new Date(cursor),
      },
    };
  }

  const messages = await prisma.message.findMany(queryOptions);

  let nextCursor = null;
  if (messages.length > take) {
    const lastMessage = messages[take];
    nextCursor = lastMessage.createdAt.toISOString();
    messages.pop(); // Remove the extra item
  }

  return {
    messages: messages.reverse(), // Return in chronological order
    nextCursor,
  };
};

/**
 * Create a new message in a conversation.
 * @param {string} senderId - The sender's user ID.
 * @param {string} conversationId - The conversation ID.
 * @param {string} content - The message content.
 * @returns {object} The created message with sender info.
 */
export const createMessage = async (senderId, conversationId, content) => {
  if (!content || content.trim().length === 0) {
    throw Object.assign(new Error("Message content cannot be empty"), { statusCode: 400 });
  }

  // Verify the sender is a participant (skip for global)
  if (conversationId !== "global") {
    const participant = await prisma.conversationParticipant.findUnique({
      where: {
        userId_conversationId: {
          userId: senderId,
          conversationId,
        },
      },
    });

    if (!participant) {
      throw Object.assign(new Error("You are not a participant in this conversation"), { statusCode: 403 });
    }
  }

  // Create message and update conversation's updatedAt in a transaction
  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        senderId,
        conversationId,
        content: content.trim(),
      },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            profilePicture: true,
          },
        },
      },
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
  ]);

  return message;
};

/**
 * Mark a message as delivered.
 * @param {string} messageId - The message ID.
 * @returns {object} The updated message.
 */
export const markAsDelivered = async (messageId) => {
  const message = await prisma.message.update({
    where: { id: messageId },
    data: { deliveredAt: new Date() },
  });
  return message;
};

/**
 * Mark all messages in a conversation as read for a given user.
 * Only marks messages NOT sent by the user.
 * @param {string} conversationId - The conversation ID.
 * @param {string} userId - The user marking messages as read.
 * @returns {object} Update result with count of affected messages.
 */
export const markAsRead = async (conversationId, userId) => {
  const result = await prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  return result;
};
