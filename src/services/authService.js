import { getAuth } from "firebase-admin/auth";
import prisma from "../utils/prisma.js";

/**
 * Verify a Firebase ID token and upsert the user into the database.
 * @param {string} token - Firebase ID token from the client.
 * @returns {object} The upserted user record.
 */
export const verifyAndUpsertUser = async (token) => {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    throw Object.assign(new Error("Server Firebase not configured"), { statusCode: 500 });
  }

  const decodedToken = await getAuth().verifyIdToken(token);

  const { uid, email, name, picture } = decodedToken;

  if (!email) {
    throw Object.assign(new Error("Email is required"), { statusCode: 400 });
  }

  // Derive a username from the email prefix
  const username = email.split("@")[0];

  const user = await prisma.user.upsert({
    where: { id: uid },
    update: {
      email,
      profilePicture: picture || null,
      isOnline: true,
      lastSeen: new Date(),
    },
    create: {
      id: uid,
      email,
      username: username,
      profilePicture: picture || null,
      isOnline: true,
      lastSeen: new Date(),
    },
  });

  return user;
};
