import { initializeApp, cert } from "firebase-admin/app";

const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

let app;

if (!serviceAccountKey) {
  console.warn("⚠️ WARNING: FIREBASE_SERVICE_ACCOUNT_KEY is not set in .env");
  console.warn("⚠️ Firebase authentication will not work until this is configured.");
} else {
  try {
    const serviceAccount = JSON.parse(serviceAccountKey);
    app = initializeApp({
      credential: cert(serviceAccount),
    });
  } catch (error) {
    console.error("❌ Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY:", error.message);
  }
}

export default app;
