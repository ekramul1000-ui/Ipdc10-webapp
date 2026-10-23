import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBY4TKYF7x6upbiePxXJv1zHrUkRk2UFo8",
  authDomain: "ipdc10.firebaseapp.com",
  projectId: "ipdc10",
  storageBucket: "ipdc10.firebasestorage.app",
  messagingSenderId: "99429230588",
  appId: "1:99429230588:web:17e65d977c50b8b7c57479"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
