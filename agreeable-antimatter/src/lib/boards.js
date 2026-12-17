import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  arrayUnion,
} from "firebase/firestore";
import { auth, db } from "./firebase.js";

// Looks up one user by username.
// Returns { uid, username, displayName }, or null if nobody has that username.
export async function findUserByUsername(username) {
  const q = query(
    collection(db, "users"),
    where("username", "==", username.trim().toLowerCase())
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const d = snapshot.docs[0];
  return { uid: d.id, ...d.data() };
}

export async function createBoard(name, memberUids = []) {
  if (!auth.currentUser) throw new Error("You must be logged in to create a board.");
  if (!name.trim()) throw new Error("A board needs a title.");

  const uid = auth.currentUser.uid;
  const ref = await addDoc(collection(db, "boards"), {
    name: name.trim(),
    ownerId: uid,
    members: [...new Set([uid, ...memberUids])],
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getMyBoards() {
  if (!auth.currentUser) throw new Error("You must be logged in.");

  const uid = auth.currentUser.uid;
  const q = query(collection(db, "boards"), where("members", "array-contains", uid));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function inviteUser(boardId, username) {
  if (!auth.currentUser) throw new Error("You must be logged in.");

  const user = await findUserByUsername(username);
  if (!user) throw new Error("No user with that username.");

  await updateDoc(doc(db, "boards", boardId), {
    members: arrayUnion(user.uid),
  });
}

// Gets one board's data, or null if it doesn't exist.
// Firestore refuses (throws an error) if you aren't a member of that board.
export async function getBoard(boardId) {
  if (!auth.currentUser) throw new Error("You must be logged in.");

  const snap = await getDoc(doc(db, "boards", boardId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}