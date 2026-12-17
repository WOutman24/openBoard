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
