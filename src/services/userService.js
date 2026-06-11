import prisma from "../utils/prisma.js";

/**
 * Search for users by username or email, excluding the current user.
 * @param {string} query - The search term.
 * @param {string} currentUserId - The ID of the currently authenticated user.
 * @returns {Array} Matching user records.
 */
export const searchUsers = async (query, currentUserId) => {
  if (!query || query.trim().length === 0) {
    return [];
  }

  const users = await prisma.user.findMany({
    where: {
      AND: [
        { id: { not: currentUserId } },
        {
          OR: [
            { username: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
          ],
        },
      ],
    },
    select: {
      id: true,
      email: true,
      username: true,
      profilePicture: true,
      isOnline: true,
      lastSeen: true,
    },
    take: 20,
  });

  return users;
};
