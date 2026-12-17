import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";

// Turns a username into the fake email Firebase needs
function toEmail(username) {
  return username + "@openboard.example";
}

function cleanUsername(username) {
  const name = username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(name)) {
    throw new Error("Username must be 3-20 letters, numbers, or underscores.");
  }
  return name;
}

export async function signUp(username, password, displayName) {
  const name = cleanUsername(username);
  const cred = await createUserWithEmailAndPassword(auth, toEmail(name), password);

  // Profile data goes in Firestore, filed under the user's UID
  await setDoc(doc(db, "users", cred.user.uid), {
    username: name,
    displayName: displayName.trim(),
  });
  return cred.user;
}

export async function logIn(username, password) {
  const name = cleanUsername(username);
  const cred = await signInWithEmailAndPassword(auth, toEmail(name), password);
  return cred.user;
}

export function logOut() {
  return signOut(auth);
}

// Calls your function with the user when logged in, or null when logged out
export function onUserChanged(callback) {
  return onAuthStateChanged(auth, callback);
}

// Gets { username, displayName } for a user ID, or null if none exists
export async function getProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
}