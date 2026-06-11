import prisma from "../utils/prisma.js";

/**
 * Get all conversations for a user, ordered by most recent message.
 * Includes other participant info, last message, and unread count.
 * @param {string} userId - The authenticated user's ID.
 * @returns {Array} Conversations with metadata.
 */
export const getUserConversations = async (userId) => {
  const conversations = await prisma.conversation.findMany({
    where: {
      participants: {
        some: { userId },
      },
    },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              username: true,
              profilePicture: true,
              isOnline: true,
              lastSeen: true,
            },
          },
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
  });

  // Build response with unread counts
  const result = await Promise.all(
    conversations.map(async (conv) => {
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: conv.id,
          senderId: { not: userId },
          readAt: null,
        },
      });

      const otherParticipant = conv.participants.find(
        (p) => p.userId !== userId
      );

      const lastMessage = conv.messages[0] || null;

      return {
        id: conv.id,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
        otherUser: otherParticipant ? otherParticipant.user : null,
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              content: lastMessage.content,
              senderId: lastMessage.senderId,
              createdAt: lastMessage.createdAt,
            }
          : null,
        unreadCount,
      };
    })
  );

  // Sort by last message time (most recent first), conversations without messages go last
  result.sort((a, b) => {
    const aTime = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : new Date(a.createdAt).getTime();
    const bTime = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : new Date(b.createdAt).getTime();
    return bTime - aTime;
  });

  // Fetch Global Chat
  try {
    const globalConv = await prisma.conversation.findUnique({
      where: { id: "global" },
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (globalConv) {
      const globalLastMessage = globalConv.messages[0] || null;
      result.unshift({
        id: globalConv.id,
        isGlobal: true,
        name: globalConv.name,
        createdAt: globalConv.createdAt,
        updatedAt: globalConv.updatedAt,
        otherUser: null, // Global chat has no single 'otherUser'
        lastMessage: globalLastMessage
          ? {
              id: globalLastMessage.id,
              content: globalLastMessage.content,
              senderId: globalLastMessage.senderId,
              createdAt: globalLastMessage.createdAt,
            }
          : null,
        unreadCount: 0,
      });
    }
  } catch (error) {
    // Graceful fallback if schema not migrated
  }

  return result;
};

/**
 * Create a new 1-to-1 conversation or return an existing one.
 * @param {string} currentUserId - The authenticated user's ID.
 * @param {string} participantId - The other user's ID.
 * @returns {object} The conversation with participant info.
 */
export const createOrGetConversation = async (currentUserId, participantId) => {
  if (currentUserId === participantId) {
    throw Object.assign(new Error("Cannot create a conversation with yourself"), { statusCode: 400 });
  }

  // Check that the participant exists
  const participantExists = await prisma.user.findUnique({
    where: { id: participantId },
  });

  if (!participantExists) {
    throw Object.assign(new Error("Participant not found"), { statusCode: 404 });
  }

  // Check if a 1-to-1 conversation already exists between these two users
  const existingConversation = await prisma.conversation.findFirst({
    where: {
      AND: [
        { participants: { some: { userId: currentUserId } } },
        { participants: { some: { userId: participantId } } },
      ],
    },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              username: true,
              profilePicture: true,
              isOnline: true,
              lastSeen: true,
            },
          },
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (existingConversation) {
    const otherParticipant = existingConversation.participants.find(
      (p) => p.userId !== currentUserId
    );
    const lastMessage = existingConversation.messages[0] || null;

    return {
      id: existingConversation.id,
      createdAt: existingConversation.createdAt,
      updatedAt: existingConversation.updatedAt,
      otherUser: otherParticipant ? otherParticipant.user : null,
      lastMessage: lastMessage
        ? {
            id: lastMessage.id,
            content: lastMessage.content,
            senderId: lastMessage.senderId,
            createdAt: lastMessage.createdAt,
          }
        : null,
      unreadCount: 0,
    };
  }

  // Create a new conversation with both participants
  const newConversation = await prisma.conversation.create({
    data: {
      participants: {
        create: [
          { userId: currentUserId },
          { userId: participantId },
        ],
      },
    },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              username: true,
              profilePicture: true,
              isOnline: true,
              lastSeen: true,
            },
          },
        },
      },
    },
  });

  const otherParticipant = newConversation.participants.find(
    (p) => p.userId !== currentUserId
  );

  return {
    id: newConversation.id,
    createdAt: newConversation.createdAt,
    updatedAt: newConversation.updatedAt,
    otherUser: otherParticipant ? otherParticipant.user : null,
    lastMessage: null,
    unreadCount: 0,
  };
};
