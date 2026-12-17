import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBaUcMfs2wa5C5x579k23Z5IfhhCFcA2a8",
  authDomain: "openboard-20a59.firebaseapp.com",
  projectId: "openboard-20a59",
  storageBucket: "openboard-20a59.firebasestorage.app",
  messagingSenderId: "193294111451",
  appId: "1:193294111451:web:1bc0f6fcd623bb96c432fe",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);