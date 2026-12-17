import { useEffect, useRef, useState } from "react";
import { toggleMusic, isPlaying } from "../../lib/musicPlayer.js";
import "./MusicPost.css";

// Music: a cassette tape stuck straight to the board. Click it to play; the two reels spin while it plays.
// musicPlayer.js adds and removes the "playing" class itself, so every tape with the same key stays in step.
export default function MusicPost({ post, preview }) {
  const key = post.id || "preview"; // which cassette is playing (see musicPlayer.js)
  const text = post.title || (preview ? "Song name" : "");
  const [problem, setProblem] = useState(""); // shown on the label for a moment when a song can't play
  const resetTimer = useRef(null);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const play = () => {
    if (!post.music) return;
    toggleMusic(key, post.music, (message) => {
      setProblem(message);
      clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setProblem(""), 3500);
    });
  };

  // longer names get smaller writing so the whole song name fits
  const size = text.length > 26 ? " tiny" : text.length > 16 ? " small" : "";
  return (
    <div
      className={"cassette" + (post.music ? " playable" : "") + (isPlaying(key) ? " playing" : "")}
      data-key={key}
      title={post.music ? "Click to play" : ""}
      onClick={play}
    >
      <div className="cassette-label">
        <span className={"cassette-title" + size}>{problem || text}</span>
      </div>
      <div className="cassette-window">
        <span className="reel" />
        <span className="reel" />
      </div>
    </div>
  );
}
