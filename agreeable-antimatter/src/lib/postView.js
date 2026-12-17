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
