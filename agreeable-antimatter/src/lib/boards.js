import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase.js";

export async function createBoard(name) {
  if (!auth.currentUser) throw new Error("You must be logged in to create a board.");

  const uid = auth.currentUser.uid;
  const ref = await addDoc(collection(db, "boards"), {
    name: name,
    ownerId: uid,
    members: [uid],
    createdAt: serverTimestamp(),
  });
  return ref.id;
}