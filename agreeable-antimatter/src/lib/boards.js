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
  arrayRemove,
  orderBy,
  onSnapshot,
  runTransaction,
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

// The post types that are games. The board's game widget offers one button per entry.
export const GAME_TYPES = ["ttt", "dots"];

// The starting state of a game post.
//   turn: "X" or "O". winner: "", "X", "O" or "draw".
//   playerX / playerO: user IDs. The first two people to play claim X and O.
// Tic-tac-toe: cells has 9 entries (left to right, top to bottom), each "", "X" or "O".
// Dots and boxes (4x4 dots, 3x3 boxes): edges has 24 entries, each "" or who drew it:
//   0-11 are the horizontal lines (4 rows of 3), 12-23 the vertical lines (3 rows of 4).
//   boxes has 9 entries: who closed each box.
function newGameFields(type) {
  const seats = { turn: "X", winner: "", playerX: "", playerO: "", nameX: "", nameO: "" };
  if (type === "dots") return { ...seats, edges: Array(24).fill(""), boxes: Array(9).fill("") };
  return { ...seats, cells: Array(9).fill("") };
}

// Saves a post on a board. x and y are the post's center, as a fraction (0 to 1) of the board.
export async function createPost(boardId, post) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  if (!["note", "list", "photo", "draw", ...GAME_TYPES].includes(post.type)) throw new Error("Unknown post type.");

  const clean = {
    type: post.type,
    title: String(post.title || "").trim().slice(0, POST_LIMITS.title),
    x: clamp01(post.x),
    y: clamp01(post.y),
    tilt: Number(post.tilt) || 0,
    authorId: auth.currentUser.uid,
    createdAt: serverTimestamp(),
    z: Math.floor(Date.now() / 1000), // stacking order: a higher number sits on top (new posts go on top)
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
    clean.checked = []; // positions of the items that have been ticked off
  } else if (GAME_TYPES.includes(post.type)) {
    clean.title = "";
    Object.assign(clean, newGameFields(post.type));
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

const postRef = (boardId, postId) => doc(db, "boards", boardId, "posts", postId);

// Ticks or unticks one item of a to-do list post.
// arrayUnion / arrayRemove change just that one entry, so two people ticking different items don't clash.
export async function setListItemChecked(boardId, postId, index, checked) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  await updateDoc(postRef(boardId, postId), {
    checked: checked ? arrayUnion(index) : arrayRemove(index),
  });
}

// Replaces a drawing post's picture with a new one (after someone draws on it).
export async function saveDrawing(boardId, postId, image) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  if (!String(image).startsWith("data:image/")) throw new Error("Not a picture.");
  if (image.length > POST_LIMITS.imageChars) throw new Error("That drawing is too large.");
  await updateDoc(postRef(boardId, postId), { image });
}

// The eight ways to win tic-tac-toe, as cell numbers 0-8
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

// "X" or "O" if someone has won, "draw" if the board is full, otherwise ""
function gameWinner(cells) {
  for (const [a, b, c] of LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a];
  }
  return cells.every(Boolean) ? "draw" : "";
}

// Works out which seat (X or O) the logged-in user plays in a game.
// The first person to play becomes X, the next different person becomes O, anyone else just watches.
// A new claim is written into `changes`. Returns "X", "O", or null for a spectator.
function seatFor(game, uid, displayName, changes) {
  if (game.playerX === uid) return "X";
  if (game.playerO === uid) return "O";
  if (!game.playerX) {
    changes.playerX = uid;
    changes.nameX = displayName;
    return "X";
  }
  if (!game.playerO) {
    changes.playerO = uid;
    changes.nameO = displayName;
    return "O";
  }
  return null;
}

// Plays one move on a tic-tac-toe post as the logged-in user.
// It runs as a transaction: Firestore re-checks the game right before saving,
// so two people clicking at the same moment can't both get the same turn.
// Returns what happened: "moved", "wait" (not your turn), "watching" (two others are playing),
// "taken" (square already filled), "over" (game finished) or "missing".
export async function playMove(boardId, postId, cell, displayName) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  const uid = auth.currentUser.uid;
  const ref = postRef(boardId, postId);

  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return "missing";
    const game = snap.data();
    if (game.type !== "ttt") return "missing";
    if (game.winner) return "over";
    if (game.cells[cell]) return "taken";

    const changes = {};
    const mark = seatFor(game, uid, displayName, changes);
    if (!mark) return "watching";
    if (game.turn !== mark) return "wait"; // not your turn

    const cells = [...game.cells];
    cells[cell] = mark;
    changes.cells = cells;
    changes.winner = gameWinner(cells);
    changes.turn = mark === "X" ? "O" : "X";
    tx.update(ref, changes);
    return "moved";
  });
}

// The four lines around a dots-and-boxes box (box 0-8, left to right, top to bottom)
function boxEdges(box) {
  const r = Math.floor(box / 3);
  const c = box % 3;
  return [
    r * 3 + c,           // top
    (r + 1) * 3 + c,     // bottom
    12 + r * 4 + c,      // left
    12 + r * 4 + c + 1,  // right
  ];
}

// Draws one line in a dots-and-boxes game as the logged-in user. Same seats and answers as playMove.
// Closing a box scores it and gives you another turn.
export async function playEdge(boardId, postId, edge, displayName) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  const uid = auth.currentUser.uid;
  const ref = postRef(boardId, postId);

  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return "missing";
    const game = snap.data();
    if (game.type !== "dots") return "missing";
    if (game.winner) return "over";
    if (game.edges[edge]) return "taken";

    const changes = {};
    const mark = seatFor(game, uid, displayName, changes);
    if (!mark) return "watching";
    if (game.turn !== mark) return "wait";

    const edges = [...game.edges];
    edges[edge] = mark;

    // did this line finish any box?
    const boxes = [...game.boxes];
    let closed = 0;
    for (let b = 0; b < 9; b++) {
      if (!boxes[b] && boxEdges(b).every((e) => edges[e])) {
        boxes[b] = mark;
        closed++;
      }
    }

    changes.edges = edges;
    changes.boxes = boxes;
    changes.turn = closed > 0 ? mark : mark === "X" ? "O" : "X"; // closing a box means play again

    if (boxes.every(Boolean)) {
      const xs = boxes.filter((m) => m === "X").length;
      const os = boxes.length - xs;
      changes.winner = xs > os ? "X" : os > xs ? "O" : "draw";
    }
    tx.update(ref, changes);
    return "moved";
  });
}

// Clears a game for another round (the same two players keep their seats).
export async function resetGame(boardId, postId, type) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  const { cells, edges, boxes } = newGameFields(type);
  const board = type === "dots" ? { edges, boxes } : { cells };
  await updateDoc(postRef(boardId, postId), { ...board, turn: "X", winner: "" });
}

// Moves a post to a new spot (x and y are fractions, 0 to 1, of the board).
// z is its new stacking order: pass a number higher than every other post's to put it on top.
export async function movePost(boardId, postId, x, y, z) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  const changes = { x: clamp01(x), y: clamp01(y) };
  if (Number.isFinite(z)) changes.z = z;
  await updateDoc(postRef(boardId, postId), changes);
}

// Sets a post on fire. This only records WHEN and WHERE: every open board sees the change
// and plays the burning animation by itself. Nothing is deleted; the post grows back afterwards.
// x and y are where the fire starts, as fractions (0 to 1) of the post.
export async function burnPost(boardId, postId, x, y) {
  if (!auth.currentUser) throw new Error("You must be logged in.");
  await updateDoc(postRef(boardId, postId), {
    burnId: Date.now() + "-" + Math.random().toString(36).slice(2, 8), // a new id = a new fire
    burnX: clamp01(x),
    burnY: clamp01(y),
  });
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