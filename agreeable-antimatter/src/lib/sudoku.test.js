import { describe, it, expect } from "vitest";
import { generate, countSolutions, DIFFICULTIES, isDifficulty } from "./sudoku.js";

// every row, column and 3x3 box holds 1-9 exactly once
function isSolved(grid) {
  if (!/^[1-9]{81}$/.test(grid)) return false;
  const groups = [];
  for (let i = 0; i < 9; i++) {
    groups.push([...Array(9).keys()].map((k) => i * 9 + k)); // row
    groups.push([...Array(9).keys()].map((k) => k * 9 + i)); // column
    const top = Math.floor(i / 3) * 27 + (i % 3) * 3;
    groups.push([0, 1, 2, 9, 10, 11, 18, 19, 20].map((k) => top + k)); // box
  }
  return groups.every((g) => new Set(g.map((i) => grid[i])).size === 9);
}

describe("generate", () => {
  for (const difficulty of Object.keys(DIFFICULTIES)) {
    it("makes a valid " + difficulty + " puzzle with exactly one answer", () => {
      const { puzzle, solution } = generate(difficulty);
      expect(isSolved(solution)).toBe(true);
      expect(puzzle).toMatch(/^[0-9]{81}$/);
      // every given number matches the solution
      for (let i = 0; i < 81; i++) if (puzzle[i] !== "0") expect(puzzle[i]).toBe(solution[i]);
      // it gives as many clues as the difficulty asks for (more only if removing any would allow two answers)
      const clues = [...puzzle].filter((c) => c !== "0").length;
      expect(clues).toBeGreaterThanOrEqual(DIFFICULTIES[difficulty]);
      expect(countSolutions(puzzle)).toBe(1);
    });
  }

  it("treats an unknown difficulty as easy", () => {
    const { puzzle } = generate("impossible");
    expect([...puzzle].filter((c) => c !== "0").length).toBeGreaterThanOrEqual(DIFFICULTIES.easy);
  });
});

describe("countSolutions", () => {
  it("finds one answer for a finished grid", () => {
    const { solution } = generate("easy");
    expect(countSolutions(solution)).toBe(1);
  });

  it("stops counting at the limit for an empty grid", () => {
    expect(countSolutions("0".repeat(81))).toBe(2);
  });
});

it("isDifficulty knows the three levels", () => {
  expect(["easy", "medium", "hard"].every(isDifficulty)).toBe(true);
  expect(isDifficulty("toString")).toBe(false);
});
