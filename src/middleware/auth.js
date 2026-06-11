import { getAuth } from "firebase-admin/auth";

/**
 * Express middleware to verify Firebase ID tokens.
 * Extracts Bearer token from Authorization header,
 * verifies it with Firebase Admin, and attaches decoded user to req.user.
 */
const authMiddleware = async (req, res, next) => {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      return res.status(500).json({ error: "Server Firebase not configured" });
    }

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or invalid authorization header" });
    }

    const token = authHeader.split("Bearer ")[1];

    if (!token) {
      return res.status(401).json({ error: "No token provided" });
    }

    const decodedToken = await getAuth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error("Auth middleware error:", error.message);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

export default authMiddleware;
