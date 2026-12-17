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

export async function getMyBoards(){
  if (!auth.currentUser) throw new Error("You must be logged in.");

  const uid = auth.currentUser.uid;
  const q = query(colloection(db, "boards"), where("members", "array-contains", uid));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}


export async function inviteUser(boardId, username) {
  if (!auth.currentUser) throw new Error("You must be logged in.");

  //query the users database for any users with the invited username
  const q = query(
    collection(db, "users"),
    where("username", "==", username.trim().toLowerCase())
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) throw new Error("No user with that username.");

  const invitedUid = snapshot.docs[0].id;

  await updateDoc(doc(db, "boards", boardId), {
    members: arrayUnion(invitedUid),
  });
}