import "dotenv/config";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
};

console.log("Testing Firebase API Key:", firebaseConfig.apiKey);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Attempt a dummy login just to trigger API key validation
signInWithEmailAndPassword(auth, "test@test.com", "password123")
  .then(() => console.log("Success (unexpected)"))
  .catch((e) => {
    console.error("Firebase Auth Error:", e.code, e.message);
  });
