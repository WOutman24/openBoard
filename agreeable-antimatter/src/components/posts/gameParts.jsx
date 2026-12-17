// Pieces shared by the two-player games (tic-tac-toe, Connect Four, dots and boxes)

// How a game's two seats are named before anyone has joined
export const SEAT_LABELS = {
  ttt: { X: "X", O: "O" },
  dots: { X: "Red", O: "Blue" },
  c4: { X: "Red", O: "Yellow" },
};

// The line of text under a game: whose turn it is, or who won
export function gameStatus(post) {
  const label = SEAT_LABELS[post.type] || SEAT_LABELS.ttt;
  const who = (mark) => (mark === "X" ? post.nameX : post.nameO) || label[mark];
  if (post.winner === "draw") return "It's a draw!";
  if (post.winner) return who(post.winner) + " wins!";
  if (!post.playerX) return "Be the first to play (" + label.X + ")";
  if (!post.playerO && post.turn === "O") return who("X") + " is " + label.X + ". Waiting for an opponent";
  return who(post.turn || "X") + "'s turn (" + label[post.turn || "X"] + ")";
}

export function GameStatus({ post }) {
  return <p className="game-status">{gameStatus(post)}</p>;
}

// shown once a game has a winner (or is a draw)
export function PlayAgain({ post, label = "Play again" }) {
  if (!post.winner) return null;
  return <button type="button" className="game-reset">{label}</button>;
}

// "x" or "o" for a mark, so it can be used as a class name
export const markClass = (mark) => (mark ? " " + mark.toLowerCase() : "");
