import { describe, it, expect } from "vitest";
import {
  C4_COLS,
  C4_ROWS,
  newGameFields,
  seatFor,
  otherMark,
  tttWinner,
  c4Winner,
  c4DropRow,
  boxEdges,
  drawEdge,
  hangmanState,
} from "./gameRules.js";

// "X.O......" style strings make boards easy to read in tests ("." = empty)
const cells = (s) => [...s].map((c) => (c === "." ? "" : c));

describe("newGameFields", () => {
  it("starts every game with X to play and nobody seated", () => {
    for (const type of ["ttt", "c4", "dots"]) {
      const game = newGameFields(type);
      expect(game).toMatchObject({ turn: "X", winner: "", playerX: "", playerO: "" });
    }
  });

  it("gives each game the right sized board", () => {
    expect(newGameFields("ttt").cells).toHaveLength(9);
    expect(newGameFields("c4").cells).toHaveLength(C4_COLS * C4_ROWS);
    expect(newGameFields("dots").edges).toHaveLength(24);
    expect(newGameFields("dots").boxes).toHaveLength(9);
  });
});

describe("seatFor", () => {
  it("seats the first player as X and the second as O", () => {
    const game = { playerX: "", playerO: "" };
    const changes = {};
    expect(seatFor(game, "kev", "Kev", changes)).toBe("X");
    expect(changes).toEqual({ playerX: "kev", nameX: "Kev" });

    const later = {};
    expect(seatFor({ playerX: "kev", playerO: "" }, "wil", "Wil", later)).toBe("O");
    expect(later).toEqual({ playerO: "wil", nameO: "Wil" });
  });

  it("keeps players in their seats without writing anything", () => {
    const game = { playerX: "kev", playerO: "wil" };
    const changes = {};
    expect(seatFor(game, "kev", "Kev", changes)).toBe("X");
    expect(seatFor(game, "wil", "Wil", changes)).toBe("O");
    expect(changes).toEqual({});
  });

  it("makes a third person a spectator", () => {
    expect(seatFor({ playerX: "kev", playerO: "wil" }, "sam", "Sam", {})).toBeNull();
  });
});

it("otherMark swaps turns", () => {
  expect(otherMark("X")).toBe("O");
  expect(otherMark("O")).toBe("X");
});

describe("tttWinner", () => {
  it("finds rows, columns and diagonals", () => {
    expect(tttWinner(cells("XXX......"))).toBe("X");
    expect(tttWinner(cells("O..O..O.."))).toBe("O");
    expect(tttWinner(cells("X...X...X"))).toBe("X");
    expect(tttWinner(cells("..O.O.O.."))).toBe("O");
  });

  it("calls a full board with no line a draw", () => {
    expect(tttWinner(cells("XOXXOOOXX"))).toBe("draw");
  });

  it("returns nothing while the game is still going", () => {
    expect(tttWinner(cells("........."))).toBe("");
    expect(tttWinner(cells("XO.......")))
      .toBe("");
  });
});

describe("Connect Four", () => {
  const empty = () => Array(C4_COLS * C4_ROWS).fill("");
  const put = (board, r, c, mark) => { board[r * C4_COLS + c] = mark; return board; };

  it("drops a disc to the lowest empty row", () => {
    const board = empty();
    expect(c4DropRow(board, 3)).toBe(C4_ROWS - 1);
    put(board, C4_ROWS - 1, 3, "X");
    expect(c4DropRow(board, 3)).toBe(C4_ROWS - 2);
  });

  it("reports a full column", () => {
    const board = empty();
    for (let r = 0; r < C4_ROWS; r++) put(board, r, 0, r % 2 ? "X" : "O");
    expect(c4DropRow(board, 0)).toBe(-1);
  });

  it("finds four in a row in every direction", () => {
    const across = empty(); for (let c = 1; c < 5; c++) put(across, 5, c, "X");
    const down = empty(); for (let r = 2; r < 6; r++) put(down, r, 6, "O");
    const diag = empty(); for (let k = 0; k < 4; k++) put(diag, k, k, "X");
    const anti = empty(); for (let k = 0; k < 4; k++) put(anti, k, 6 - k, "O");
    expect(c4Winner(across)).toBe("X");
    expect(c4Winner(down)).toBe("O");
    expect(c4Winner(diag)).toBe("X");
    expect(c4Winner(anti)).toBe("O");
  });

  it("does not count three in a row, or a line that wraps onto the next row", () => {
    const three = empty(); for (let c = 0; c < 3; c++) put(three, 5, c, "X");
    expect(c4Winner(three)).toBe("");
    const wrap = empty(); put(wrap, 0, 5, "X"); put(wrap, 0, 6, "X"); put(wrap, 1, 0, "X"); put(wrap, 1, 1, "X");
    expect(c4Winner(wrap)).toBe("");
  });

  it("calls a full board with no four a draw", () => {
    // rows alternate between these two patterns: no four line up anywhere
    const board = cells("XXOOXXO" + "OOXXOOX" + "XXOOXXO" + "OOXXOOX" + "XXOOXXO" + "OOXXOOX");
    expect(c4Winner(board)).toBe("draw");
  });
});

describe("dots and boxes", () => {
  it("lists the four lines around each box", () => {
    expect(boxEdges(0)).toEqual([0, 3, 12, 13]);
    expect(boxEdges(4)).toEqual([4, 7, 17, 18]);
    expect(boxEdges(8)).toEqual([8, 11, 22, 23]);
  });

  it("uses every line, and the inside lines are shared by two boxes", () => {
    const uses = Array(24).fill(0);
    for (let b = 0; b < 9; b++) for (const e of boxEdges(b)) uses[e]++;
    expect(uses.every((n) => n === 1 || n === 2)).toBe(true);
    expect(uses.filter((n) => n === 2)).toHaveLength(12);
  });

  it("passes the turn when a line closes nothing", () => {
    const result = drawEdge(newGameFields("dots"), 0, "X");
    expect(result.edges[0]).toBe("X");
    expect(result.turn).toBe("O");
    expect(result.boxes.every((b) => b === "")).toBe(true);
    expect(result.winner).toBe("");
  });

  it("scores a closed box and gives another turn", () => {
    const game = newGameFields("dots");
    for (const e of [0, 3, 12]) game.edges[e] = "O";
    const result = drawEdge(game, 13, "X");
    expect(result.boxes[0]).toBe("X");
    expect(result.turn).toBe("X");
  });

  it("does not change the game it was given", () => {
    const game = newGameFields("dots");
    drawEdge(game, 5, "X");
    expect(game.edges[5]).toBe("");
  });

  it("names the winner once every box is closed", () => {
    const game = newGameFields("dots");
    game.edges = Array(24).fill("X");
    game.edges[23] = "";
    game.boxes = ["X", "X", "X", "X", "O", "O", "O", "O", ""];
    expect(drawEdge(game, 23, "X").winner).toBe("X");
    expect(drawEdge(game, 23, "O").winner).toBe("O");
  });
});

describe("hangmanState", () => {
  it("counts only wrong guesses", () => {
    expect(hangmanState("HELLO", ["H", "Z", "Q", "L"])).toEqual({ wrong: 2, won: false, lost: false });
  });

  it("is won when every letter is guessed", () => {
    expect(hangmanState("HELLO", ["H", "E", "L", "O"]).won).toBe(true);
  });

  it("is lost after six wrong guesses", () => {
    expect(hangmanState("AB", ["Z", "Y", "X", "W", "V"]).lost).toBe(false);
    expect(hangmanState("AB", ["Z", "Y", "X", "W", "V", "U"]).lost).toBe(true);
  });

  it("is not won with an empty word", () => {
    expect(hangmanState("", []).won).toBe(false);
  });
});
