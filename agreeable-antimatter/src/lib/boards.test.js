// boards.js talks to Firestore. Here Firestore is replaced by a tiny fake, so the tests can check what
// would be saved (and what each move answers) without a network or a real database.
import { describe, it, expect, vi, beforeEach } from "vitest";

const fake = vi.hoisted(() => ({
  added: [], // every addDoc: { path, data }
  updates: [], // every update: { path, data }
  post: null, // the post a transaction reads
  user: { displayName: "Kev" }, // the logged-in user's profile
}));

vi.mock("./firebase.js", () => ({ auth: { currentUser: { uid: "me" } }, db: {} }));
vi.mock("firebase/firestore", () => {
  const path = (...parts) => parts.slice(1).join("/");
  return {
    collection: path,
    doc: path,
    query: (...args) => args,
    where: () => null,
    orderBy: () => null,
    getDocs: vi.fn(),
    onSnapshot: vi.fn(),
    deleteDoc: vi.fn(async () => {}),
    serverTimestamp: () => "NOW",
    arrayUnion: (...values) => ({ union: values }),
    arrayRemove: (...values) => ({ remove: values }),
    addDoc: vi.fn(async (p, data) => {
      fake.added.push({ path: p, data });
      return { id: "new-id" };
    }),
    getDoc: vi.fn(async () => ({ exists: () => !!fake.user, data: () => fake.user })),
    updateDoc: vi.fn(async (p, data) => fake.updates.push({ path: p, data })),
    runTransaction: async (db, run) =>
      run({
        get: async () => ({ exists: () => !!fake.post, data: () => fake.post }),
        update: (p, data) => fake.updates.push({ path: p, data }),
      }),
  };
});

const boards = await import("./boards.js");
const { createPost, playMove, playColumn, playEdge, votePoll, guessLetter, setSudokuCell, resetGame, lifeProgress, POST_LIMITS } = boards;
import { newGameFields, C4_COLS, C4_ROWS } from "./gameRules.js";

const lastAdded = () => fake.added.at(-1).data;
const lastUpdate = () => fake.updates.at(-1).data;

beforeEach(() => {
  fake.added.length = 0;
  fake.updates.length = 0;
  fake.post = null;
  fake.user = { displayName: "Kev" };
});

describe("createPost", () => {
  it("refuses unknown post types", async () => {
    await expect(createPost("b1", { type: "banner" })).rejects.toThrow("Unknown post type");
  });

  it("saves a note on the board, trimmed and cut to the limits", async () => {
    const id = await createPost("b1", { type: "note", title: "  Hello  ", body: "x".repeat(2000), x: 2, y: -1, tilt: 1.5 });
    expect(id).toBe("new-id");
    expect(fake.added[0].path).toBe("boards/b1/posts");
    const saved = lastAdded();
    expect(saved).toMatchObject({ type: "note", title: "Hello", x: 1, y: 0, tilt: 1.5, authorId: "me" });
    expect(saved.body).toHaveLength(POST_LIMITS.body);
  });

  it("needs a title or a body for a note", async () => {
    await expect(createPost("b1", { type: "note", title: " ", body: "" })).rejects.toThrow("title or a description");
  });

  it("keeps a list's non-empty items, up to the limit", async () => {
    const items = ["  milk ", "", "eggs", ...Array(20).fill("more")];
    await createPost("b1", { type: "list", title: "Shop", items });
    expect(lastAdded().items).toHaveLength(POST_LIMITS.maxItems);
    expect(lastAdded().items.slice(0, 2)).toEqual(["milk", "eggs"]);
    expect(lastAdded().checked).toEqual([]);
  });

  it("keeps a post's lifespan between 1 hour and 5 days", async () => {
    await createPost("b1", { type: "note", title: "a", lifespanHours: 9999 });
    expect(lastAdded().lifespanHours).toBe(POST_LIMITS.maxHours);
    await createPost("b1", { type: "note", title: "a", lifespanHours: -5 });
    expect(lastAdded().lifespanHours).toBe(1);
    await createPost("b1", { type: "note", title: "a" });
    expect(lastAdded().lifespanHours).toBe(POST_LIMITS.defaultHours);
  });

  it("starts games fresh, with no title, for 24 hours", async () => {
    await createPost("b1", { type: "c4", title: "ignored", lifespanHours: 100 });
    expect(lastAdded()).toMatchObject({ ...newGameFields("c4"), title: "", lifespanHours: 24 });
  });

  it("needs a question and two choices for a poll", async () => {
    await expect(createPost("b1", { type: "poll", title: "", items: ["a", "b"] })).rejects.toThrow("question");
    await expect(createPost("b1", { type: "poll", title: "Lunch?", items: ["a", " "] })).rejects.toThrow("two choices");
    await createPost("b1", { type: "poll", title: "Lunch?", items: ["a", "b", "c", "d", "e", "f"] });
    expect(lastAdded().options).toEqual(["a", "b", "c", "d", "e"]);
    expect(lastAdded().votes).toEqual({});
  });

  it("only accepts a countdown to a time in the coming month", async () => {
    const hour = 3600000;
    await expect(createPost("b1", { type: "countdown", target: Date.now() - hour })).rejects.toThrow("future");
    await expect(createPost("b1", { type: "countdown", target: Date.now() + 40 * 24 * hour })).rejects.toThrow("too far");
    await createPost("b1", { type: "countdown", target: Date.now() + 10 * hour });
    expect(lastAdded().title).toBe("Countdown");
    expect(lastAdded().lifespanHours).toBe(10 + 24); // stays a day after the moment
  });

  it("keeps only the site and id of a song", async () => {
    await expect(createPost("b1", { type: "music", music: { provider: "vimeo", id: "x" } })).rejects.toThrow("YouTube or Spotify");
    await createPost("b1", { type: "music", music: { provider: "youtube", kind: "video", id: "dQw4w9WgXcQ", extra: "nope" } });
    expect(lastAdded().music).toEqual({ provider: "youtube", kind: "video", id: "dQw4w9WgXcQ" });
    expect(lastAdded().title).toBe("Untitled tape");
    expect(lastAdded().authorName).toBe("Kev");
  });

  it("saves a hangman word as capital letters only", async () => {
    await expect(createPost("b1", { type: "hangman", word: "ab" })).rejects.toThrow("3 to 12 letters");
    await createPost("b1", { type: "hangman", word: "Hello, World!" });
    expect(lastAdded()).toMatchObject({ word: "HELLOWORLD", guesses: [], title: "" });
  });

  it("works out a Krillion score instead of trusting the pasted one", async () => {
    const tiers = ["schooler", "schooler", "rare", "schooler", "schooler", "rare", "deepcut"];
    await expect(createPost("b1", { type: "krillion", tiers: tiers.slice(1), day: 3 })).rejects.toThrow("Krillion");
    await createPost("b1", { type: "krillion", tiers, day: 155, score: 99999, beaten: 82.46 });
    expect(lastAdded()).toMatchObject({ day: 155, score: 325, beaten: 82.5, title: "Kev", authorName: "Kev" });
  });

  it("only takes pictures for photos and drawings", async () => {
    await expect(createPost("b1", { type: "photo", image: "https://example.com/cat.jpg" })).rejects.toThrow("needs a photo");
    await expect(createPost("b1", { type: "draw", image: "data:image/png;base64," + "a".repeat(POST_LIMITS.imageChars) })).rejects.toThrow("too large");
    await createPost("b1", { type: "draw", image: "data:image/png;base64,abc" });
    expect(lastAdded().image).toBe("data:image/png;base64,abc");
  });
});

describe("tic-tac-toe moves", () => {
  const game = (extra = {}) => ({ type: "ttt", ...newGameFields("ttt"), ...extra });

  it("seats the first player and plays their move", async () => {
    fake.post = game();
    expect(await playMove("b1", "p1", 4, "Me")).toBe("moved");
    expect(lastUpdate()).toMatchObject({ playerX: "me", nameX: "Me", turn: "O", winner: "" });
    expect(lastUpdate().cells[4]).toBe("X");
  });

  it("records a win", async () => {
    fake.post = game({ playerX: "me", playerO: "you", cells: ["X", "X", "", "O", "O", "", "", "", ""] });
    expect(await playMove("b1", "p1", 2, "Me")).toBe("moved");
    expect(lastUpdate().winner).toBe("X");
  });

  it("answers why a move can't be played", async () => {
    fake.post = game({ playerX: "you", playerO: "me", turn: "X" });
    expect(await playMove("b1", "p1", 0, "Me")).toBe("wait");
    fake.post = game({ playerX: "a", playerO: "b" });
    expect(await playMove("b1", "p1", 0, "Me")).toBe("watching");
    fake.post = game({ cells: ["X", "", "", "", "", "", "", "", ""] });
    expect(await playMove("b1", "p1", 0, "Me")).toBe("taken");
    fake.post = game({ winner: "O" });
    expect(await playMove("b1", "p1", 0, "Me")).toBe("over");
    fake.post = null;
    expect(await playMove("b1", "p1", 0, "Me")).toBe("missing");
    expect(fake.updates).toHaveLength(0);
  });
});

describe("Connect Four moves", () => {
  it("drops the disc to the bottom of the column", async () => {
    fake.post = { type: "c4", ...newGameFields("c4") };
    expect(await playColumn("b1", "p1", 2, "Me")).toBe("moved");
    expect(lastUpdate().cells[(C4_ROWS - 1) * C4_COLS + 2]).toBe("X");
  });

  it("says when a column is full, and refuses columns that don't exist", async () => {
    const cells = Array(C4_COLS * C4_ROWS).fill("");
    for (let r = 0; r < C4_ROWS; r++) cells[r * C4_COLS] = "O";
    fake.post = { type: "c4", ...newGameFields("c4"), cells };
    expect(await playColumn("b1", "p1", 0, "Me")).toBe("full");
    await expect(playColumn("b1", "p1", 7, "Me")).rejects.toThrow("Bad column");
  });
});

it("dots and boxes: closing a box keeps your turn", async () => {
  const game = { type: "dots", ...newGameFields("dots"), playerX: "me", playerO: "you" };
  for (const e of [0, 3, 12]) game.edges[e] = "O";
  fake.post = game;
  expect(await playEdge("b1", "p1", 13, "Me")).toBe("moved");
  expect(lastUpdate()).toMatchObject({ turn: "X" });
  expect(lastUpdate().boxes[0]).toBe("X");
  expect(lastUpdate()).not.toHaveProperty("winner");
});

describe("polls", () => {
  it("counts one vote per person", async () => {
    fake.post = { type: "poll", options: ["a", "b"], votes: {} };
    expect(await votePoll("b1", "p1", 1)).toBe("voted");
    expect(lastUpdate()).toEqual({ "votes.me": 1 });
    fake.post = { type: "poll", options: ["a", "b"], votes: { me: 0 } };
    expect(await votePoll("b1", "p1", 1)).toBe("already");
  });

  it("refuses choices that don't exist", async () => {
    fake.post = { type: "poll", options: ["a", "b"], votes: {} };
    expect(await votePoll("b1", "p1", 2)).toBe("bad");
    expect(await votePoll("b1", "p1", 0.5)).toBe("bad");
  });
});

describe("hangman guesses", () => {
  const game = (extra = {}) => ({ type: "hangman", word: "HELLO", guesses: [], authorId: "you", ...extra });

  it("adds a new letter", async () => {
    fake.post = game({ guesses: ["H"] });
    expect(await guessLetter("b1", "p1", "e")).toBe("ok");
    expect(lastUpdate()).toEqual({ guesses: ["H", "E"] });
  });

  it("answers why a guess can't be made", async () => {
    fake.post = game({ authorId: "me" });
    expect(await guessLetter("b1", "p1", "A")).toBe("mine");
    fake.post = game({ guesses: ["A"] });
    expect(await guessLetter("b1", "p1", "a")).toBe("guessed");
    fake.post = game({ guesses: ["H", "E", "L", "O"] });
    expect(await guessLetter("b1", "p1", "Z")).toBe("done");
    fake.post = game();
    expect(await guessLetter("b1", "p1", "1")).toBe("bad");
  });
});

describe("sudoku squares", () => {
  const solution = "1".repeat(81);
  const puzzle = "0" + "1".repeat(80);

  it("won't change a given square", async () => {
    fake.post = { type: "sudoku", phase: "play", puzzle, solution, entries: puzzle };
    expect(await setSudokuCell("b1", "p1", 5, 3)).toBe("locked");
  });

  it("saves the finishing time when the last square is right", async () => {
    fake.post = { type: "sudoku", phase: "play", puzzle, solution, entries: puzzle };
    expect(await setSudokuCell("b1", "p1", 0, 1)).toBe("ok");
    expect(lastUpdate()).toEqual({ entries: solution, solvedAt: "NOW" });
  });

  it("doesn't save a time for a wrong number", async () => {
    fake.post = { type: "sudoku", phase: "play", puzzle, solution, entries: puzzle };
    await setSudokuCell("b1", "p1", 0, 2);
    expect(lastUpdate()).toEqual({ entries: "2" + "1".repeat(80) });
  });
});

it("resetGame clears the board but keeps the players", async () => {
  await resetGame("b1", "p1", "ttt");
  expect(lastUpdate()).toEqual({ cells: Array(9).fill(""), turn: "X", winner: "" });
});

describe("lifeProgress", () => {
  const made = (msAgo) => ({ toMillis: () => 1_000_000_000 - msAgo });

  it("goes from 0 to 1 over the post's lifespan", () => {
    const now = 1_000_000_000;
    expect(lifeProgress({ lifespanHours: 2, createdAt: made(0) }, now)).toBe(0);
    expect(lifeProgress({ lifespanHours: 2, createdAt: made(3600000) }, now)).toBe(0.5);
    expect(lifeProgress({ lifespanHours: 2, createdAt: made(2 * 3600000) }, now)).toBe(1);
  });

  it("is null for old posts without a lifespan (they never expire)", () => {
    expect(lifeProgress({ createdAt: made(0) })).toBeNull();
    expect(lifeProgress({ lifespanHours: 24, createdAt: null })).toBeNull();
  });
});
