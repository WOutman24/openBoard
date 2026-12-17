// Sudoku puzzles. A grid is an 81-character string, row by row; "0" means an empty square.
// generate() makes a finished grid by shuffling a known-valid pattern, then removes squares one at a time,
// keeping a removal only if the puzzle still has exactly one solution.

export const DIFFICULTIES = {
  easy: 40, // how many squares are given (the clues)
  medium: 32,
  hard: 26,
};

const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

// A finished grid: start from a valid pattern, then shuffle digits, rows and columns in ways that keep it valid.
function fullGrid() {
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const order = () => shuffle([0, 1, 2]).flatMap((band) => shuffle([0, 1, 2]).map((i) => band * 3 + i));
  const rows = order();
  const cols = order();
  let out = "";
  for (const r of rows) {
    for (const c of cols) out += digits[(r * 3 + Math.floor(r / 3) + c) % 9];
  }
  return out;
}

// How many solutions does this puzzle have? Stops counting at `limit`. (Backtracking, always filling
// the square with the fewest possible digits next.)
export function countSolutions(puzzle, limit = 2) {
  const cells = puzzle.split("").map(Number);
  const rowMask = Array(9).fill(0);
  const colMask = Array(9).fill(0);
  const boxMask = Array(9).fill(0);
  const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
  cells.forEach((v, i) => {
    if (!v) return;
    const bit = 1 << v;
    rowMask[Math.floor(i / 9)] |= bit;
    colMask[i % 9] |= bit;
    boxMask[box(i)] |= bit;
  });
  let found = 0;
  const search = () => {
    let best = -1;
    let bestOptions = 10;
    let bestMask = 0;
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue;
      const used = rowMask[Math.floor(i / 9)] | colMask[i % 9] | boxMask[box(i)];
      let options = 0;
      for (let d = 1; d <= 9; d++) if (!(used & (1 << d))) options++;
      if (options < bestOptions) {
        best = i;
        bestOptions = options;
        bestMask = used;
        if (options <= 1) break;
      }
    }
    if (best === -1) {
      found++;
      return;
    }
    for (let d = 1; d <= 9 && found < limit; d++) {
      const bit = 1 << d;
      if (bestMask & bit) continue;
      cells[best] = d;
      rowMask[Math.floor(best / 9)] |= bit;
      colMask[best % 9] |= bit;
      boxMask[box(best)] |= bit;
      search();
      rowMask[Math.floor(best / 9)] &= ~bit;
      colMask[best % 9] &= ~bit;
      boxMask[box(best)] &= ~bit;
      cells[best] = 0;
    }
  };
  search();
  return found;
}

// Returns { puzzle, solution } for "easy", "medium" or "hard".
export function generate(difficulty) {
  const clues = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  const solution = fullGrid();
  const puzzle = solution.split("");
  let given = 81;
  for (const i of shuffle([...Array(81).keys()])) {
    if (given <= clues) break;
    const keep = puzzle[i];
    puzzle[i] = "0";
    if (countSolutions(puzzle.join("")) === 1) given--;
    else puzzle[i] = keep; // removing it would allow more than one answer, so leave it
  }
  return { puzzle: puzzle.join(""), solution };
}

export const isDifficulty = (d) => Object.prototype.hasOwnProperty.call(DIFFICULTIES, d);
