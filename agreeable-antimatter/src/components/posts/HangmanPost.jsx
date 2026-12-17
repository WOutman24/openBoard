import { HANGMAN_MAX_WRONG } from "../../lib/boards.js";
import "./HangmanPost.css";

// Hangman: a gallows that fills in with each wrong guess, the word as blanks, and a keyboard of letters.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const INK = "#2b2410";
const RED = "#d32f2f";

function Line({ x1, y1, x2, y2, color = INK }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={3} strokeLinecap="round" />;
}

function Gallows({ wrong }) {
  // the person appears one part per wrong guess: head, body, arms, legs
  const parts = [
    <circle key="head" cx={78} cy={29} r={9} fill="none" stroke={RED} strokeWidth={3} />,
    <Line key="body" x1={78} y1={38} x2={78} y2={64} color={RED} />,
    <Line key="arm-l" x1={78} y1={44} x2={64} y2={56} color={RED} />,
    <Line key="arm-r" x1={78} y1={44} x2={92} y2={56} color={RED} />,
    <Line key="leg-l" x1={78} y1={64} x2={66} y2={82} color={RED} />,
    <Line key="leg-r" x1={78} y1={64} x2={90} y2={82} color={RED} />,
  ];
  return (
    <svg viewBox="0 0 120 100" className="hm-gallows">
      {/* the frame is always there */}
      <Line x1={10} y1={94} x2={70} y2={94} />
      <Line x1={25} y1={94} x2={25} y2={8} />
      <Line x1={25} y1={8} x2={78} y2={8} />
      <Line x1={78} y1={8} x2={78} y2={20} />
      {parts.slice(0, wrong)}
    </svg>
  );
}

export default function HangmanPost({ post, preview, viewerId }) {
  const word = post.word || (preview ? "______" : "");
  const guesses = post.guesses || [];
  const wrong = guesses.filter((g) => !word.includes(g)).length;
  const won = word.length > 0 && [...word].every((c) => guesses.includes(c));
  const lost = wrong >= HANGMAN_MAX_WRONG;

  let status;
  if (won) status = "Solved! Nice guessing";
  else if (lost) status = "Out of guesses!";
  else if (viewerId && post.authorId === viewerId) status = "You picked the word. Watch them guess!";
  else status = (post.authorName ? post.authorName + " picked the word. " : "") + (HANGMAN_MAX_WRONG - wrong) + " wrong guesses left";

  return (
    <>
      <h3 className="post-title">Hangman</h3>
      <Gallows wrong={Math.min(wrong, HANGMAN_MAX_WRONG)} />
      <div className="hm-word">
        {[...word].map((c, i) => {
          const known = guesses.includes(c);
          return (
            <span key={i} className={"hm-letter" + (lost && !known ? " missed" : "")}>
              {known || lost ? c : ""}
            </span>
          );
        })}
      </div>
      <div className="hm-keys">
        {[...LETTERS].map((letter) => {
          const used = guesses.includes(letter);
          const state = used ? (word.includes(letter) ? " hit" : " miss") : "";
          return (
            <button key={letter} type="button" className={"hm-key" + state + (used || won || lost ? " used" : "")} data-letter={letter}>
              {letter}
            </button>
          );
        })}
      </div>
      <p className="game-status">{status}</p>
    </>
  );
}
