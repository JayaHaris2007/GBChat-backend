import { verifyAndUpsertUser } from "../services/authService.js";

/**
 * POST /api/auth/login
 * Receives { token } in body, verifies with Firebase Admin, upserts user.
 */
export const login = async (req, res, next) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: "Token is required" });
    }

    const user = await verifyAndUpsertUser(token);

    return res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
};
