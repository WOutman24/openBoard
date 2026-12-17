// The rules of the board games, with no database in sight: who won, where a disc lands, which
// boxes a line closes, who sits in which seat. boards.js uses these inside its transactions, and
// the post components use them to draw the games, so both always agree.

// ---------- seats ----------
export const C4_COLS = 7;
export const C4_ROWS = 6;
export const HANGMAN_MAX_WRONG = 6;

// The starting state of a game post.
//   turn: "X" or "O". winner: "", "X", "O" or "draw".
//   playerX / playerO: user IDs. The first two people to play claim X and O.
// Tic-tac-toe: cells has 9 entries (left to right, top to bottom), each "", "X" or "O".
// Connect Four: cells has 42 entries (7 columns x 6 rows), row by row from the top.
// Dots and boxes (4x4 dots, 3x3 boxes): edges has 24 entries, each "" or who drew it:
//   0-11 are the horizontal lines (4 rows of 3), 12-23 the vertical lines (3 rows of 4).
//   boxes has 9 entries: who closed each box.
export function newGameFields(type) {
  const seats = { turn: "X", winner: "", playerX: "", playerO: "", nameX: "", nameO: "" };
  if (type === "dots") return { ...seats, edges: Array(24).fill(""), boxes: Array(9).fill("") };
  if (type === "c4") return { ...seats, cells: Array(C4_COLS * C4_ROWS).fill("") };
  return { ...seats, cells: Array(9).fill("") };
}

// Works out which seat (X or O) a user plays in a game.
// The first person to play becomes X, the next different person becomes O, anyone else just watches.
// A new claim is written into `changes`. Returns "X", "O", or null for a spectator.
export function seatFor(game, uid, displayName, changes) {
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

export const otherMark = (mark) => (mark === "X" ? "O" : "X");

// ---------- tic-tac-toe ----------
// The eight ways to win, as cell numbers 0-8
export const TTT_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

// "X" or "O" if someone has won, "draw" if the board is full, otherwise ""
export function tttWinner(cells) {
  for (const [a, b, c] of TTT_LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a];
  }
  return cells.every(Boolean) ? "draw" : "";
}

// ---------- Connect Four ----------
// "X" or "O" if someone has four in a row, "draw" if the board is full, otherwise ""
export function c4Winner(cells) {
  const at = (r, c) => (r >= 0 && r < C4_ROWS && c >= 0 && c < C4_COLS ? cells[r * C4_COLS + c] : "");
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const mark = at(r, c);
      if (!mark) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        if ([1, 2, 3].every((k) => at(r + dr * k, c + dc * k) === mark)) return mark;
      }
    }
  }
  return cells.every(Boolean) ? "draw" : "";
}

// The row a disc dropped in `col` lands on (the lowest empty one), or -1 if the column is full
export function c4DropRow(cells, col) {
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (!cells[r * C4_COLS + col]) return r;
  }
  return -1;
}

// ---------- dots and boxes ----------
// The four lines around a box (box 0-8, left to right, top to bottom)
export function boxEdges(box) {
  const r = Math.floor(box / 3);
  const c = box % 3;
  return [
    r * 3 + c,           // top
    (r + 1) * 3 + c,     // bottom
    12 + r * 4 + c,      // left
    12 + r * 4 + c + 1,  // right
  ];
}

// What drawing `edge` as `mark` does: the new edges and boxes, whose turn is next (closing a box
// means you play again), and the winner once every box is closed ("" until then).
export function drawEdge(game, edge, mark) {
  const edges = [...game.edges];
  edges[edge] = mark;
  const boxes = [...game.boxes];
  let closed = 0;
  for (let b = 0; b < 9; b++) {
    if (!boxes[b] && boxEdges(b).every((e) => edges[e])) {
      boxes[b] = mark;
      closed++;
    }
  }
  let winner = "";
  if (boxes.every(Boolean)) {
    const xs = boxes.filter((m) => m === "X").length;
    const os = boxes.length - xs;
    winner = xs > os ? "X" : os > xs ? "O" : "draw";
  }
  return { edges, boxes, turn: closed > 0 ? mark : otherMark(mark), winner };
}

// ---------- hangman ----------
// How a hangman game stands: wrong guesses so far, and whether it was won or lost
export function hangmanState(word, guesses) {
  const wrong = guesses.filter((g) => !word.includes(g)).length;
  const won = word.length > 0 && [...word].every((c) => guesses.includes(c));
  return { wrong, won, lost: wrong >= HANGMAN_MAX_WRONG };
}
