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
  orderBy,
  onSnapshot,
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

export const POST_LIMITS = {
  title: 20,
  body: 1000,
  item: 20,
  maxItems: 8,
  imageChars: 700000, // keeps a photo well under Firestore's 1MB document limit
};

const clamp01 = (n) => Math.min(1, Math.max(0, Number(n) || 0));

// Saves a post on a board. x and y are the post's center, as a fraction (0 to 1) of the board.
export async function createPost(boardId, post) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  if (!["note", "list", "photo", "draw"].includes(post.type)) throw new Error("Unknown post type.");

  const clean = {
    type: post.type,
    title: String(post.title || "").trim().slice(0, POST_LIMITS.title),
    x: clamp01(post.x),
    y: clamp01(post.y),
    tilt: Number(post.tilt) || 0,
    authorId: auth.currentUser.uid,
    createdAt: serverTimestamp(),
  };

  if (post.type === "note") {
    clean.body = String(post.body || "").trim().slice(0, POST_LIMITS.body);
    if (!clean.title && !clean.body) throw new Error("A note needs a title or a description.");
  } else if (post.type === "list") {
    clean.items = (post.items || [])
      .map((t) => String(t).trim().slice(0, POST_LIMITS.item))
      .filter(Boolean)
      .slice(0, POST_LIMITS.maxItems);
    if (clean.items.length === 0) throw new Error("A list needs at least one item.");
  } else if (post.type === "photo" || post.type === "draw") {
    // a photo and a drawing are both stored as a small picture inside the post
    if (!String(post.image || "").startsWith("data:image/")) {
      throw new Error(post.type === "photo" ? "A photo post needs a photo." : "Draw something first.");
    }
    if (post.image.length > POST_LIMITS.imageChars) throw new Error("That picture is too large.");
    clean.image = post.image;
  }

  const ref = await addDoc(collection(db, "boards", boardId, "posts"), clean);
  return ref.id;
}

// Watches a board's posts live. onChange is called with a list of changes:
//   [{ kind: "added" | "modified" | "removed", post: { id, ...postData } }, ...]
// Right away it reports every existing post as "added", then reports new ones as they appear.
// Returns a function that stops the watching.
export function subscribeToPosts(boardId, onChange) {
  const q = query(collection(db, "boards", boardId, "posts"), orderBy("createdAt"));
  return onSnapshot(
    q,
    (snapshot) => {
      onChange(
        snapshot.docChanges().map((c) => ({
          kind: c.type,
          post: { id: c.doc.id, ...c.doc.data() },
        }))
      );
    },
    (e) => console.error("Couldn't watch the posts:", e)
  );
}