import { toggleMusic, isPlaying } from "./musicPlayer.js";
import { TIERS, tierByKey, ANSWER_COUNT, totalPoints } from "./krillion.js";

// who is looking at the board (so a poll can show which choice is yours)
let viewerId = "";
export function setViewer(uid) {
  viewerId = uid || "";
}

// Builds the HTML element for one post. Used by the create-post page and the board page.
// showPlaceholders = true fills empty fields with example text (for previews).

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text; // textContent keeps typed text from running as HTML
  return e;
}

// How a game's two seats are named before anyone has joined
const SEAT_LABELS = {
  ttt: { X: "X", O: "O" },
  dots: { X: "Red", O: "Blue" },
  c4: { X: "Red", O: "Yellow" },
};

// The line of text under a game: whose turn it is, or who won
function gameStatus(post) {
  const label = SEAT_LABELS[post.type] || SEAT_LABELS.ttt;
  const who = (mark) => (mark === "X" ? post.nameX : post.nameO) || label[mark];
  if (post.winner === "draw") return "It's a draw!";
  if (post.winner) return who(post.winner) + " wins!";
  if (!post.playerX) return "Be the first to play (" + label.X + ")";
  if (!post.playerO && post.turn === "O") return who("X") + " is " + label.X + ". Waiting for an opponent";
  return who(post.turn || "X") + "'s turn (" + label[post.turn || "X"] + ")";
}

const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs) {
  const e = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) e.setAttribute(name, value);
  return e;
}

// Dots and boxes: a 4x4 grid of dots drawn as an SVG. Each undrawn line has a wide invisible
// "edge" on top of it that the board listens to for clicks.
function dotsBoard(post) {
  const SPACING = 50;
  const MARGIN = 15;
  const at = (i) => MARGIN + i * SPACING;
  const colors = { X: "#d32f2f", O: "#1e63c8" };
  const edges = post.edges || Array(24).fill("");
  const boxes = post.boxes || Array(9).fill("");

  const board = svg("svg", { viewBox: "0 0 180 180", class: "dots-board" });

  // closed boxes get a tint of their owner's color
  boxes.forEach((owner, b) => {
    if (!owner) return;
    board.appendChild(svg("rect", {
      x: at(b % 3) + 4, y: at(Math.floor(b / 3)) + 4,
      width: SPACING - 8, height: SPACING - 8,
      fill: colors[owner], opacity: 0.28,
    }));
  });

  // the lines: 0-11 horizontal (4 rows of 3), 12-23 vertical (3 rows of 4)
  edges.forEach((owner, e) => {
    let x1, y1, x2, y2;
    if (e < 12) {
      const r = Math.floor(e / 3), c = e % 3;
      x1 = at(c); y1 = at(r); x2 = at(c + 1); y2 = y1;
    } else {
      const r = Math.floor((e - 12) / 4), c = (e - 12) % 4;
      x1 = at(c); y1 = at(r); x2 = x1; y2 = at(r + 1);
    }
    const group = svg("g", {});
    group.appendChild(svg("line", {
      x1, y1, x2, y2, class: "seg",
      stroke: owner ? colors[owner] : "rgba(43,36,16,0.18)",
      "stroke-width": owner ? 5 : 2,
      "stroke-linecap": "round",
    }));
    if (!owner) {
      const hit = svg("line", { x1, y1, x2, y2, class: "edge", stroke: "transparent", "stroke-width": 18, "stroke-linecap": "round" });
      hit.dataset.edge = e;
      group.appendChild(hit);
    }
    board.appendChild(group);
  });

  // the dots go on top
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      board.appendChild(svg("circle", { cx: at(c), cy: at(r), r: 4.5, fill: "#2b2410" }));
    }
  }
  return board;
}

// "Kevin 3 - 2 Wilder" under a dots-and-boxes board
function dotsScore(post) {
  const label = SEAT_LABELS.dots;
  const boxes = post.boxes || [];
  const xs = boxes.filter((m) => m === "X").length;
  const os = boxes.filter((m) => m === "O").length;
  return (post.nameX || label.X) + " " + xs + " - " + os + " " + (post.nameO || label.O);
}


// Krillion: a "dive log" chart. Each answer is a line hanging down from the surface; the rarer the answer, the deeper it goes.
const SAMPLE_TIERS = ["schooler", "rare", "plankton", "deepcut", "schooler", "star", "rare"];
function diveChart(tierKeys) {
  const W = 196, H = 112, TOP = 6, DEEP = 92;
  const chart = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "dive-chart" });
  // the water gets darker with depth (four bands)
  ["#d8f2fb", "#a9dcf0", "#6fb7e0", "#3b86c4"].forEach((fill, i) => {
    chart.appendChild(svg("rect", { x: 0, y: TOP + (i * (H - TOP)) / 4, width: W, height: (H - TOP) / 4 + 0.5, fill }));
  });
  chart.appendChild(svg("rect", { x: 0, y: TOP - 2, width: W, height: 3, fill: "#fdfcf5" })); // surface
  tierKeys.forEach((key, i) => {
    const tier = tierByKey(key) || TIERS[0];
    const x = 14 + i * 28;
    const length = Math.max(2, (tier.points / 100) * DEEP);
    chart.appendChild(svg("line", { x1: x, y1: TOP, x2: x, y2: TOP + length, stroke: "rgba(255,255,255,0.75)", "stroke-width": 2, "stroke-dasharray": "3 3" }));
    chart.appendChild(svg("circle", { cx: x, cy: TOP + length, r: tier.points ? 7 : 4, fill: tier.color, stroke: "#12324f", "stroke-width": 1.5 }));
  });
  return chart;
}

// Poll: a gold star sticker for each vote. They overlap and pile up along each choice's row like a bar graph.
function starSticker(option, i) {
  const star = svg("svg", { viewBox: "0 0 24 24", class: "poll-star" });
  star.appendChild(svg("polygon", {
    points: "12,1.8 15,8.6 22.4,9.3 16.8,14.2 18.5,21.5 12,17.7 5.5,21.5 7.2,14.2 1.6,9.3 9,8.6",
    fill: "#ffd400", stroke: "#c27a00", "stroke-width": 1.4, "stroke-linejoin": "round",
  }));
  star.style.transform = "rotate(" + (((i * 47 + option * 19) % 40) - 20) + "deg)"; // each sticker is stuck on a little crooked
  star.style.top = ((i * 5 + option * 3) % 5) - 2 + "px";
  return star;
}

function pollBody(inner, post, showPlaceholders) {
  let options = post.options || post.items || [];
  options = options.filter((t) => String(t).trim());
  if (options.length === 0 && showPlaceholders) options = ["Choice 1", "Choice 2"];
  const votes = post.votes || {};
  const counts = options.map(() => 0);
  Object.values(votes).forEach((choice) => {
    if (counts[choice] !== undefined) counts[choice]++;
  });
  const mine = viewerId ? votes[viewerId] : undefined;

  const STARS_WIDTH = 152; // room for stars; they squeeze closer together as the pile grows
  const STAR = 20;
  options.forEach((text, i) => {
    const row = el("button", "poll-opt" + (mine === i ? " mine" : ""));
    row.type = "button";
    row.dataset.option = i;
    row.append(el("span", "poll-label", (mine === i ? "✓ " : "") + text));
    const line = el("div", "poll-line");
    const pile = el("div", "poll-pile");
    const step = counts[i] > 1 ? Math.min(STAR, (STARS_WIDTH - STAR) / (counts[i] - 1)) : 0;
    for (let v = 0; v < counts[i]; v++) {
      const star = starSticker(i, v);
      star.style.left = v * step + "px";
      pile.appendChild(star);
    }
    line.append(pile, el("span", "poll-count", String(counts[i])));
    row.appendChild(line);
    inner.appendChild(row);
  });
  const total = counts.reduce((a, b) => a + b, 0);
  inner.appendChild(el("p", "poll-total", total + (total === 1 ? " vote" : " votes") + (mine === undefined ? "" : " · you voted")));
}

// Music: a cassette tape stuck straight to the board. Click it to play; the two reels spin while it plays.
function cassettePost(inner, post, showPlaceholders) {
  const key = post.id || "preview"; // which cassette is playing (see musicPlayer.js)
  const text = post.title || (showPlaceholders ? "Song name" : "");
  const tape = el("div", "cassette" + (post.music ? " playable" : ""));
  tape.dataset.key = key;
  tape.title = post.music ? "Click to play" : "";
  if (isPlaying(key)) tape.classList.add("playing"); // this post was redrawn while its song was playing

  const label = el("div", "cassette-label");
  // longer names get smaller writing so the whole song name fits
  const size = text.length > 26 ? " tiny" : text.length > 16 ? " small" : "";
  const title = el("span", "cassette-title" + size, text);
  label.appendChild(title);
  const window = el("div", "cassette-window");
  window.append(el("span", "reel"), el("span", "reel"));
  tape.append(label, window);

  let resetTimer = null;
  tape.addEventListener("click", () => {
    if (!post.music) return;
    toggleMusic(key, post.music, (message) => {
      // couldn't play: say so on the label for a moment
      title.textContent = message;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { title.textContent = text; }, 3500);
    });
  });
  inner.appendChild(tape);
}

// Countdown: a calendar page with flip tiles for days, hours, minutes and seconds.
// One timer (started the first time a countdown is built) updates every countdown on the page.
const pad = (n) => String(n).padStart(2, "0");
function updateCountdown(cd) {
  const ms = Number(cd.dataset.target) - Date.now();
  if (ms <= 0) {
    cd.classList.add("done");
    return;
  }
  cd.classList.remove("done");
  const total = Math.floor(ms / 1000);
  const parts = [Math.floor(total / 86400), Math.floor((total % 86400) / 3600), Math.floor((total % 3600) / 60), total % 60];
  cd.querySelectorAll(".cd-n").forEach((n, i) => { n.textContent = i === 0 ? String(parts[0]) : pad(parts[i]); });
}
let countdownTimer = null;
function countdownPost(inner, post, showPlaceholders) {
  const target = Number(post.target) || (showPlaceholders ? Date.now() + (3 * 86400 + 4 * 3600 + 25 * 60) * 1000 : 0);
  inner.appendChild(el("div", "cd-head", post.title || (showPlaceholders ? "Countdown" : "")));
  const cd = el("div", "cd");
  cd.dataset.target = target;
  const tiles = el("div", "cd-tiles");
  ["days", "hours", "mins", "secs"].forEach((label) => {
    const unit = el("div", "cd-unit");
    unit.append(el("span", "cd-n", "0"), el("span", "cd-l", label));
    tiles.appendChild(unit);
  });
  cd.append(tiles, el("div", "cd-done", "It's here!"));
  // the date, in the viewer's own time zone
  if (target) {
    cd.appendChild(el("p", "cd-when", new Date(target).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })));
  }
  inner.appendChild(cd);
  updateCountdown(cd);
  if (!countdownTimer) {
    countdownTimer = setInterval(() => document.querySelectorAll(".cd[data-target]").forEach(updateCountdown), 1000);
  }
}

// Hangman: a gallows that fills in with each wrong guess, the word as blanks, and a keyboard of letters.
const HANGMAN_MAX_WRONG = 6; // keep the same as in boards.js
function gallows(wrong) {
  const g = svg("svg", { viewBox: "0 0 120 100", class: "hm-gallows" });
  const line = (x1, y1, x2, y2) => svg("line", { x1, y1, x2, y2, stroke: "#2b2410", "stroke-width": 3, "stroke-linecap": "round" });
  // the frame is always there
  [line(10, 94, 70, 94), line(25, 94, 25, 8), line(25, 8, 78, 8), line(78, 8, 78, 20)].forEach((l) => g.appendChild(l));
  const parts = [
    svg("circle", { cx: 78, cy: 29, r: 9, fill: "none", stroke: "#d32f2f", "stroke-width": 3 }), // head
    line(78, 38, 78, 64), // body
    line(78, 44, 64, 56), // left arm
    line(78, 44, 92, 56), // right arm
    line(78, 64, 66, 82), // left leg
    line(78, 64, 90, 82), // right leg
  ];
  parts.forEach((part, i) => {
    if (i < wrong) {
      if (part.tagName === "line") part.setAttribute("stroke", "#d32f2f");
      g.appendChild(part);
    }
  });
  return g;
}

function hangmanPost(inner, post, showPlaceholders) {
  const word = post.word || (showPlaceholders ? "______" : "");
  const guesses = post.guesses || [];
  const wrong = guesses.filter((g) => !word.includes(g)).length;
  const won = word.length > 0 && [...word].every((c) => guesses.includes(c));
  const lost = wrong >= HANGMAN_MAX_WRONG;
  inner.appendChild(el("h3", "post-title", "Hangman"));
  inner.appendChild(gallows(Math.min(wrong, HANGMAN_MAX_WRONG)));

  const shown = el("div", "hm-word");
  for (const c of word) {
    const known = guesses.includes(c);
    shown.appendChild(el("span", "hm-letter" + (lost && !known ? " missed" : ""), known || lost ? c : ""));
  }
  inner.appendChild(shown);

  const keys = el("div", "hm-keys");
  for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const used = guesses.includes(letter);
    const state = used ? (word.includes(letter) ? " hit" : " miss") : "";
    const key = el("button", "hm-key" + state + (used || won || lost ? " used" : ""), letter);
    key.type = "button";
    key.dataset.letter = letter;
    keys.appendChild(key);
  }
  inner.appendChild(keys);

  let status;
  if (won) status = "Solved! Nice guessing";
  else if (lost) status = "Out of guesses!";
  else if (viewerId && post.authorId === viewerId) status = "You picked the word. Watch them guess!";
  else status = (post.authorName ? post.authorName + " picked the word. " : "") + (HANGMAN_MAX_WRONG - wrong) + " wrong guesses left";
  inner.appendChild(el("p", "game-status", status));
}

// Sudoku: one shared grid. Click a square, then a number. The post starts by asking for a difficulty.
const sudokuSelected = new Map(); // post id -> the square this viewer has picked (only on this screen)
export function selectSudokuCell(postId, index) {
  sudokuSelected.set(postId, index);
}
export function getSudokuCell(postId) {
  return sudokuSelected.get(postId);
}

function sudokuPost(inner, post) {
  inner.appendChild(el("h3", "post-title", "Sudoku"));
  if (post.phase !== "play" || !post.puzzle) {
    inner.appendChild(el("p", "sd-ask", "Pick a difficulty to start"));
    const row = el("div", "sd-diffs");
    for (const [key, label] of [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]]) {
      const b = el("button", "sd-diff", label);
      b.type = "button";
      b.dataset.diff = key;
      row.appendChild(b);
    }
    inner.appendChild(row);
    return;
  }
  const entries = post.entries || post.puzzle;
  const solved = entries === post.solution;
  const selected = solved ? undefined : sudokuSelected.get(post.id);
  const selectedDigit = selected !== undefined ? entries[selected] : "0";

  const grid = el("div", "sd-grid");
  for (let i = 0; i < 81; i++) {
    const given = post.puzzle[i] !== "0";
    const value = entries[i];
    let cls = "sd-cell";
    if (given) cls += " given";
    if (i % 9 === 2 || i % 9 === 5) cls += " r3";
    if (Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5) cls += " b3";
    if (i === selected) cls += " sel";
    else if (selectedDigit !== "0" && value === selectedDigit) cls += " same";
    const cell = el("button", cls, value === "0" ? "" : value);
    cell.type = "button";
    cell.dataset.cell = i;
    grid.appendChild(cell);
  }
  inner.appendChild(grid);

  if (!solved) {
    const pad = el("div", "sd-pad");
    for (let n = 1; n <= 9; n++) {
      const k = el("button", "sd-key", String(n));
      k.type = "button";
      k.dataset.n = n;
      pad.appendChild(k);
    }
    const erase = el("button", "sd-key erase", "x");
    erase.type = "button";
    erase.dataset.n = 0;
    erase.title = "Erase";
    pad.appendChild(erase);
    inner.appendChild(pad);
  }
  const left = [...entries].filter((c) => c === "0").length;
  const level = post.difficulty ? post.difficulty[0].toUpperCase() + post.difficulty.slice(1) + " · " : "";
  if (solved) {
    inner.appendChild(el("p", "game-status sd-congrats", "Congratulations!"));
    // how long it took: from when the puzzle was started to when the last square went in
    const t0 = post.startedAt && post.startedAt.toMillis ? post.startedAt.toMillis() : null;
    const t1 = post.solvedAt && post.solvedAt.toMillis ? post.solvedAt.toMillis() : null;
    if (t0 !== null && t1 !== null) {
      const total = Math.max(0, Math.round((t1 - t0) / 1000));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const sec = total % 60;
      const clock = (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
      inner.appendChild(el("p", "game-status", "Solved in " + clock));
    }
  } else if (left === 0) {
    // every square is filled in but something is wrong (it doesn't say which)
    inner.appendChild(el("p", "game-status sd-bad", "Some numbers are incorrect"));
  } else {
    inner.appendChild(el("p", "game-status", level + left + " squares left"));
  }
  if (solved) {
    const again = el("button", "game-reset", "New puzzle");
    again.type = "button";
    inner.appendChild(again);
  }
}

function addPlayAgain(inner, post) {
  if (!post.winner) return;
  const again = el("button", "game-reset", "Play again");
  again.type = "button";
  inner.appendChild(again);
}

export function buildPostElement(post, showPlaceholders = false) {
  const wrap = el("div", "post post-" + post.type);
  wrap.style.setProperty("--tilt", (post.tilt || 0) + "deg");
  const inner = el("div", "post-inner");

  if (post.type === "note") {
    inner.append(
      el("h3", "post-title", post.title || (showPlaceholders ? "Title" : "")),
      el("p", "post-body", post.body || (showPlaceholders ? "Write something..." : ""))
    );
  } else if (post.type === "list") {
    inner.append(el("h3", "post-title", post.title || (showPlaceholders ? "To do" : "")));
    let items = (post.items || []).filter((t) => t.trim());
    if (items.length === 0 && showPlaceholders) items = ["Add an item"];
    const ul = el("ul");
    const checked = post.checked || []; // positions of the ticked items
    items.forEach((text, i) => {
      const li = el("li", checked.includes(i) ? "done" : "");
      li.append(el("span", "box"), el("span", "item-text", text));
      ul.appendChild(li);
    });
    inner.appendChild(ul);
  } else if (post.type === "photo") {
    if (post.image && post.image.startsWith("data:image/")) {
      const img = el("img");
      img.src = post.image;
      img.alt = post.title || "photo";
      inner.appendChild(img);
    } else if (showPlaceholders) {
      inner.appendChild(el("div", "empty", "No photo yet"));
    }
    inner.appendChild(el("p", "post-caption", post.title || (showPlaceholders ? "Title" : "")));
  } else if (post.type === "draw") {
    if (post.title || showPlaceholders) {
      inner.appendChild(el("h3", "post-title", post.title || "Title"));
    }
    if (post.image && post.image.startsWith("data:image/")) {
      const img = el("img", "draw-img");
      img.src = post.image;
      img.alt = post.title || "drawing";
      inner.appendChild(img);
    } else {
      inner.appendChild(el("div", "draw-img")); // a blank sheet of paper
    }
  } else if (post.type === "countdown") {
    countdownPost(inner, post, showPlaceholders);
  } else if (post.type === "hangman") {
    hangmanPost(inner, post, showPlaceholders);
  } else if (post.type === "sudoku") {
    sudokuPost(inner, post);
  } else if (post.type === "music") {
    cassettePost(inner, post, showPlaceholders);
  } else if (post.type === "poll") {
    inner.appendChild(el("h3", "post-title", post.title || (showPlaceholders ? "Question?" : "")));
    pollBody(inner, post, showPlaceholders);
  } else if (post.type === "krillion") {
    const tiers = post.tiers && post.tiers.length === ANSWER_COUNT ? post.tiers : (showPlaceholders ? SAMPLE_TIERS : []);
    const score = post.tiers && post.tiers.length === ANSWER_COUNT ? (post.score ?? totalPoints(tiers)) : totalPoints(tiers);
    const poster = post.authorName || (showPlaceholders ? "Your name" : "");
    if (poster) inner.appendChild(el("h3", "post-title", poster));
    const big = el("div", "krill-score");
    big.append(el("span", "krill-num", String(score)), el("span", "krill-pts", "points"));
    inner.appendChild(big);
    inner.appendChild(diveChart(tiers));
    if (post.beaten !== undefined && post.beaten !== null && post.beaten !== "") {
      inner.appendChild(el("p", "krill-beat", "Beat " + post.beaten + "% of players"));
    }
  } else if (post.type === "ttt") {
    inner.appendChild(el("h3", "post-title", "Tic-tac-toe"));
    const grid = el("div", "ttt-grid");
    const cells = post.cells || ["", "", "", "", "", "", "", "", ""];
    cells.forEach((mark, i) => {
      const cell = el("button", "cell" + (mark ? " " + mark.toLowerCase() : ""), mark);
      cell.type = "button";
      cell.dataset.cell = i;
      grid.appendChild(cell);
    });
    inner.appendChild(grid);
    inner.appendChild(el("p", "game-status", gameStatus(post)));
    addPlayAgain(inner, post);
  } else if (post.type === "c4") {
    inner.appendChild(el("h3", "post-title", "Connect Four"));
    // 7 columns, each one a button that drops a disc; 6 slots per column, top to bottom
    const board = el("div", "c4-board");
    const cells = post.cells || Array(42).fill("");
    for (let c = 0; c < 7; c++) {
      const column = el("button", "c4-col");
      column.type = "button";
      column.dataset.col = c;
      column.setAttribute("aria-label", "Drop a disc in column " + (c + 1));
      for (let r = 0; r < 6; r++) {
        const mark = cells[r * 7 + c];
        column.appendChild(el("span", "c4-slot" + (mark ? " " + mark.toLowerCase() : "")));
      }
      board.appendChild(column);
    }
    inner.appendChild(board);
    inner.appendChild(el("p", "game-status", gameStatus(post)));
    addPlayAgain(inner, post);
  } else if (post.type === "dots") {
    inner.appendChild(el("h3", "post-title", "Dots and boxes"));
    inner.appendChild(dotsBoard(post));
    inner.appendChild(el("p", "game-status", gameStatus(post)));
    inner.appendChild(el("p", "game-score", dotsScore(post)));
    addPlayAgain(inner, post);
  }

  wrap.appendChild(inner);
  return wrap;
}
