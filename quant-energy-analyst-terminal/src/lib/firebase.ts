import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDU3NFINxrqrviHGCZ0uAKCIHX0qYluP1U",
  authDomain: "excellent-bolt-08gvj.firebaseapp.com",
  projectId: "excellent-bolt-08gvj",
  storageBucket: "excellent-bolt-08gvj.firebasestorage.app",
  messagingSenderId: "398215475539",
  appId: "1:398215475539:web:6eeaf11f60b5e0252cf1a6"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, "ai-studio-f7ae3937-b697-4f1f-bc21-927257594434");
