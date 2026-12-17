import { GameStatus, PlayAgain, SEAT_LABELS, markClass } from "./gameParts.jsx";
import "./TwoPlayerGames.css";

// The two-player games. The board listens for clicks on .cell, .c4-col and .edge (by their data- attributes).

export function TicTacToePost({ post }) {
  const cells = post.cells || Array(9).fill("");
  return (
    <>
      <h3 className="post-title">Tic-tac-toe</h3>
      <div className="ttt-grid">
        {cells.map((mark, i) => (
          <button key={i} type="button" className={"cell" + markClass(mark)} data-cell={i}>{mark}</button>
        ))}
      </div>
      <GameStatus post={post} />
      <PlayAgain post={post} />
    </>
  );
}

// 7 columns, each one a button that drops a disc; 6 slots per column, top to bottom
const C4_COLS = 7;
const C4_ROWS = 6;
export function ConnectFourPost({ post }) {
  const cells = post.cells || Array(C4_COLS * C4_ROWS).fill("");
  return (
    <>
      <h3 className="post-title">Connect Four</h3>
      <div className="c4-board">
        {Array.from({ length: C4_COLS }, (_, c) => (
          <button key={c} type="button" className="c4-col" data-col={c} aria-label={"Drop a disc in column " + (c + 1)}>
            {Array.from({ length: C4_ROWS }, (_, r) => (
              <span key={r} className={"c4-slot" + markClass(cells[r * C4_COLS + c])} />
            ))}
          </button>
        ))}
      </div>
      <GameStatus post={post} />
      <PlayAgain post={post} />
    </>
  );
}

// Dots and boxes: a 4x4 grid of dots drawn as an SVG. Each undrawn line has a wide invisible
// "edge" on top of it that the board listens to for clicks.
const SPACING = 50;
const MARGIN = 15;
const at = (i) => MARGIN + i * SPACING;
const COLORS = { X: "#d32f2f", O: "#1e63c8" };

// where line number e goes: 0-11 horizontal (4 rows of 3), 12-23 vertical (3 rows of 4)
function edgeEnds(e) {
  if (e < 12) {
    const r = Math.floor(e / 3), c = e % 3;
    return { x1: at(c), y1: at(r), x2: at(c + 1), y2: at(r) };
  }
  const r = Math.floor((e - 12) / 4), c = (e - 12) % 4;
  return { x1: at(c), y1: at(r), x2: at(c), y2: at(r + 1) };
}

function DotsBoard({ post }) {
  const edges = post.edges || Array(24).fill("");
  const boxes = post.boxes || Array(9).fill("");
  return (
    <svg viewBox="0 0 180 180" className="dots-board">
      {/* closed boxes get a tint of their owner's color */}
      {boxes.map((owner, b) => owner && (
        <rect key={"box" + b} x={at(b % 3) + 4} y={at(Math.floor(b / 3)) + 4} width={SPACING - 8} height={SPACING - 8} fill={COLORS[owner]} opacity={0.28} />
      ))}
      {edges.map((owner, e) => {
        const ends = edgeEnds(e);
        return (
          <g key={"edge" + e}>
            <line {...ends} className="seg" stroke={owner ? COLORS[owner] : "rgba(43,36,16,0.18)"} strokeWidth={owner ? 5 : 2} strokeLinecap="round" />
            {!owner && <line {...ends} className="edge" stroke="transparent" strokeWidth={18} strokeLinecap="round" data-edge={e} />}
          </g>
        );
      })}
      {/* the dots go on top */}
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={"dot" + i} cx={at(i % 4)} cy={at(Math.floor(i / 4))} r={4.5} fill="#2b2410" />
      ))}
    </svg>
  );
}

// "Kevin 3 - 2 Wilder" under the board
function dotsScore(post) {
  const label = SEAT_LABELS.dots;
  const boxes = post.boxes || [];
  const xs = boxes.filter((m) => m === "X").length;
  const os = boxes.filter((m) => m === "O").length;
  return (post.nameX || label.X) + " " + xs + " - " + os + " " + (post.nameO || label.O);
}

export function DotsPost({ post }) {
  return (
    <>
      <h3 className="post-title">Dots and boxes</h3>
      <DotsBoard post={post} />
      <GameStatus post={post} />
      <p className="game-score">{dotsScore(post)}</p>
      <PlayAgain post={post} />
    </>
  );
}
