// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, fireEvent, act } from "@testing-library/react";
import Post, { POST_TYPES } from "./Post.jsx";
import { gameStatus } from "./gameParts.jsx";
import { newGameFields } from "../../lib/gameRules.js";

// the cassette's player is the real YouTube/Spotify embed: replace it with a spy
const music = vi.hoisted(() => ({ toggleMusic: vi.fn(), isPlaying: vi.fn(() => false) }));
vi.mock("../../lib/musicPlayer.js", () => music);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const draw = (post, props) => render(<Post post={post} {...props} />).container;
const texts = (root, selector) => [...root.querySelectorAll(selector)].map((e) => e.textContent);

describe("Post", () => {
  it("draws the paper for every post type, tilted", () => {
    for (const type of Object.keys(POST_TYPES)) {
      const root = draw({ type, tilt: 2 });
      const paper = root.querySelector(".post");
      expect(paper.className).toBe("post post-" + type);
      expect(paper.style.getPropertyValue("--tilt")).toBe("2deg");
      cleanup();
    }
  });

  it("draws an empty paper for a type it doesn't know", () => {
    const root = draw({ type: "mystery" });
    expect(root.querySelector(".post-inner").children).toHaveLength(0);
  });

  it("fills empty fields with example text only in a preview", () => {
    expect(texts(draw({ type: "note" }, { preview: true }), ".post-title")).toEqual(["Title"]);
    cleanup();
    expect(texts(draw({ type: "note" }), ".post-title")).toEqual([""]);
  });
});

// The board finds what was clicked by these classes and data- attributes (see board.astro).
// If one of these tests fails, the board's click handling has to change too.
describe("what the board listens for", () => {
  it("tic-tac-toe squares", () => {
    const root = draw({ type: "ttt", ...newGameFields("ttt") });
    expect([...root.querySelectorAll(".cell")].map((c) => c.dataset.cell)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8"]);
  });

  it("Connect Four columns and dots-and-boxes lines", () => {
    expect(draw({ type: "c4", ...newGameFields("c4") }).querySelectorAll(".c4-col[data-col]")).toHaveLength(7);
    cleanup();
    expect(draw({ type: "dots", ...newGameFields("dots") }).querySelectorAll(".edge[data-edge]")).toHaveLength(24);
  });

  it("poll choices, hangman keys and sudoku buttons", () => {
    expect(draw({ type: "poll", options: ["a", "b"] }).querySelectorAll(".poll-opt[data-option]")).toHaveLength(2);
    cleanup();
    expect(draw({ type: "hangman", word: "CAT", guesses: [] }).querySelectorAll(".hm-key[data-letter]")).toHaveLength(26);
    cleanup();
    expect(draw({ type: "sudoku" }).querySelectorAll(".sd-diff[data-diff]")).toHaveLength(3);
  });

  it("a game's Play again button appears once it is over", () => {
    expect(draw({ type: "ttt", ...newGameFields("ttt") }).querySelector(".game-reset")).toBeNull();
    cleanup();
    expect(draw({ type: "ttt", ...newGameFields("ttt"), winner: "X" }).querySelector(".game-reset").textContent).toBe("Play again");
  });
});

describe("list", () => {
  it("ticks off checked items and skips blank ones", () => {
    const root = draw({ type: "list", title: "Shop", items: ["milk", " ", "eggs"], checked: [1] });
    expect(texts(root, ".item-text")).toEqual(["milk", "eggs"]);
    expect([...root.querySelectorAll("li")].map((li) => li.className)).toEqual(["", "done"]);
  });
});

describe("poll", () => {
  const post = { type: "poll", title: "Lunch?", options: ["Pizza", "Tacos"], votes: { a: 0, b: 0, me: 1 } };

  it("puts one star on a choice per vote", () => {
    const rows = draw(post).querySelectorAll(".poll-opt");
    expect(rows[0].querySelectorAll(".poll-star")).toHaveLength(2);
    expect(rows[1].querySelectorAll(".poll-star")).toHaveLength(1);
    expect(texts(draw(post), ".poll-count")).toEqual(["2", "1"]);
  });

  it("marks the viewer's own vote", () => {
    const root = draw(post, { viewerId: "me" });
    expect(root.querySelector(".poll-opt.mine").textContent).toContain("✓ Tacos");
    expect(root.querySelector(".poll-total").textContent).toBe("3 votes · you voted");
  });
});

describe("hangman", () => {
  const status = (post, props) => draw({ type: "hangman", ...post }, props).querySelector(".game-status").textContent;

  it("says how many wrong guesses are left", () => {
    expect(status({ word: "HELLO", guesses: ["Z"], authorName: "Kev" })).toBe("Kev picked the word. 5 wrong guesses left");
  });

  it("tells the poster to watch", () => {
    expect(status({ word: "HELLO", guesses: [], authorId: "me" }, { viewerId: "me" })).toBe("You picked the word. Watch them guess!");
  });

  it("shows the word when the game is won or lost", () => {
    expect(status({ word: "HI", guesses: ["H", "I"] })).toBe("Solved! Nice guessing");
    const root = draw({ type: "hangman", word: "HI", guesses: ["A", "B", "C", "D", "E", "F"] });
    expect(texts(root, ".hm-letter")).toEqual(["H", "I"]);
    expect(root.querySelectorAll(".hm-letter.missed")).toHaveLength(2);
    expect(root.querySelector(".game-status").textContent).toBe("Out of guesses!");
  });
});

describe("sudoku", () => {
  const puzzle = "0".repeat(10) + "5".repeat(71);
  const play = (extra) => ({ type: "sudoku", phase: "play", puzzle, entries: puzzle, solution: "x", difficulty: "hard", ...extra });

  it("asks for a difficulty before the puzzle starts", () => {
    expect(texts(draw({ type: "sudoku", phase: "choose" }), ".sd-diff")).toEqual(["Easy", "Medium", "Hard"]);
  });

  it("lights up the picked square and the squares with the same number", () => {
    const root = draw(play(), { selectedCell: 20 });
    expect(root.querySelector(".sd-cell.sel").dataset.cell).toBe("20");
    expect(root.querySelectorAll(".sd-cell.same")).toHaveLength(70);
    expect(root.querySelector(".game-status").textContent).toBe("Hard · 10 squares left");
  });

  it("says when every square is filled but something is wrong", () => {
    const full = "4".repeat(81);
    expect(draw(play({ entries: full })).querySelector(".sd-bad").textContent).toBe("Some numbers are incorrect");
  });

  it("shows how long a solved puzzle took", () => {
    const solved = "4".repeat(81);
    const root = draw(play({ entries: solved, solution: solved, startedAt: { toMillis: () => 0 }, solvedAt: { toMillis: () => 3_725_000 } }));
    expect(texts(root, ".game-status")).toEqual(["Congratulations!", "Solved in 1:02:05"]);
    expect(root.querySelector(".sd-pad")).toBeNull();
    expect(root.querySelector(".game-reset").textContent).toBe("New puzzle");
  });
});

describe("countdown", () => {
  it("counts down every second, then says it's here", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-17T12:00:00"));
    const target = Date.now() + (1 * 86400 + 2 * 3600 + 3 * 60 + 2) * 1000;
    const root = draw({ type: "countdown", title: "Trip", target });
    expect(texts(root, ".cd-n")).toEqual(["1", "02", "03", "02"]);

    act(() => vi.advanceTimersByTime(1000));
    expect(texts(root, ".cd-n")).toEqual(["1", "02", "03", "01"]);

    act(() => vi.advanceTimersByTime(2 * 86400 * 1000));
    expect(root.querySelector(".cd").className).toBe("cd done");
  });
});

describe("krillion", () => {
  it("adds up the answers' points", () => {
    const tiers = ["schooler", "schooler", "rare", "schooler", "schooler", "rare", "deepcut"];
    const root = draw({ type: "krillion", tiers, authorName: "Kev", beaten: 82 });
    expect(root.querySelector(".krill-num").textContent).toBe("325");
    expect(root.querySelector(".krill-beat").textContent).toBe("Beat 82% of players");
    expect(root.querySelectorAll(".dive-chart circle")).toHaveLength(7);
  });
});

describe("music", () => {
  it("plays the song when the tape is clicked", () => {
    const song = { provider: "youtube", kind: "video", id: "dQw4w9WgXcQ" };
    const root = draw({ id: "p1", type: "music", title: "Song", music: song });
    fireEvent.click(root.querySelector(".cassette"));
    expect(music.toggleMusic).toHaveBeenCalledWith("p1", song, expect.any(Function));
  });

  it("shows a problem on the label for a moment", () => {
    vi.useFakeTimers();
    music.toggleMusic.mockImplementationOnce((key, song, onProblem) => onProblem("Can't play that"));
    const root = draw({ id: "p1", type: "music", title: "Song", music: { provider: "youtube", kind: "video", id: "dQw4w9WgXcQ" } });
    fireEvent.click(root.querySelector(".cassette"));
    expect(root.querySelector(".cassette-title").textContent).toBe("Can't play that");
    act(() => vi.advanceTimersByTime(3500));
    expect(root.querySelector(".cassette-title").textContent).toBe("Song");
  });

  it("does nothing for a tape without a song", () => {
    music.toggleMusic.mockClear();
    fireEvent.click(draw({ type: "music", title: "Blank" }).querySelector(".cassette"));
    expect(music.toggleMusic).not.toHaveBeenCalled();
  });
});

describe("gameStatus", () => {
  it("walks through a game's life", () => {
    expect(gameStatus({ type: "c4" })).toBe("Be the first to play (Red)");
    expect(gameStatus({ type: "c4", playerX: "a", nameX: "Kev", turn: "O" })).toBe("Kev is Red. Waiting for an opponent");
    expect(gameStatus({ type: "c4", playerX: "a", playerO: "b", nameO: "Wil", turn: "O" })).toBe("Wil's turn (Yellow)");
    expect(gameStatus({ type: "dots", winner: "X", nameX: "Kev" })).toBe("Kev wins!");
    expect(gameStatus({ type: "ttt", winner: "draw" })).toBe("It's a draw!");
  });
});
