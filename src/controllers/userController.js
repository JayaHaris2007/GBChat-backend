import { searchUsers } from "../services/userService.js";

/**
 * GET /api/users/search?q=
 * Searches users by username or email, excluding the current user.
 */
export const search = async (req, res, next) => {
  try {
    const { q } = req.query;
    const currentUserId = req.user.uid;

    const users = await searchUsers(q, currentUserId);

    return res.status(200).json({ users });
  } catch (error) {
    next(error);
  }
};
