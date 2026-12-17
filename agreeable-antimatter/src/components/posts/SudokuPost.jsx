import "./SudokuPost.css";

// Sudoku: one shared grid. Click a square, then a number. The post starts by asking for a difficulty.
// `selectedCell` is the square this viewer has picked (it only exists on this screen).

const DIFFICULTIES = [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]];

// "4:07" or "1:02:09"
function clock(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
}

// how long it took: from when the puzzle was started to when the last square went in
function solveTime(post) {
  const t0 = post.startedAt?.toMillis ? post.startedAt.toMillis() : null;
  const t1 = post.solvedAt?.toMillis ? post.solvedAt.toMillis() : null;
  if (t0 === null || t1 === null) return null;
  return clock(Math.max(0, Math.round((t1 - t0) / 1000)));
}

function cellClass(i, given, value, selected, selectedDigit) {
  let cls = "sd-cell";
  if (given) cls += " given";
  if (i % 9 === 2 || i % 9 === 5) cls += " r3";
  if (Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5) cls += " b3";
  if (i === selected) cls += " sel";
  else if (selectedDigit !== "0" && value === selectedDigit) cls += " same";
  return cls;
}

export default function SudokuPost({ post, selectedCell }) {
  if (post.phase !== "play" || !post.puzzle) {
    return (
      <>
        <h3 className="post-title">Sudoku</h3>
        <p className="sd-ask">Pick a difficulty to start</p>
        <div className="sd-diffs">
          {DIFFICULTIES.map(([key, label]) => (
            <button key={key} type="button" className="sd-diff" data-diff={key}>{label}</button>
          ))}
        </div>
      </>
    );
  }

  const entries = post.entries || post.puzzle;
  const solved = entries === post.solution;
  const selected = solved ? undefined : selectedCell;
  const selectedDigit = selected !== undefined ? entries[selected] : "0";
  const left = [...entries].filter((c) => c === "0").length;
  const level = post.difficulty ? post.difficulty[0].toUpperCase() + post.difficulty.slice(1) + " · " : "";
  const time = solved ? solveTime(post) : null;

  return (
    <>
      <h3 className="post-title">Sudoku</h3>
      <div className="sd-grid">
        {Array.from({ length: 81 }, (_, i) => {
          const value = entries[i];
          return (
            <button key={i} type="button" className={cellClass(i, post.puzzle[i] !== "0", value, selected, selectedDigit)} data-cell={i}>
              {value === "0" ? "" : value}
            </button>
          );
        })}
      </div>
      {!solved && (
        <div className="sd-pad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button key={n} type="button" className="sd-key" data-n={n}>{n}</button>
          ))}
          <button type="button" className="sd-key erase" data-n={0} title="Erase">x</button>
        </div>
      )}
      {solved ? (
        <>
          <p className="game-status sd-congrats">Congratulations!</p>
          {time && <p className="game-status">{"Solved in " + time}</p>}
          <button type="button" className="game-reset">New puzzle</button>
        </>
      ) : left === 0 ? (
        // every square is filled in but something is wrong (it doesn't say which)
        <p className="game-status sd-bad">Some numbers are incorrect</p>
      ) : (
        <p className="game-status">{level + left + " squares left"}</p>
      )}
    </>
  );
}
