import { useEffect, useState } from "react";
import "./CountdownPost.css";

// Countdown: a calendar page with flip tiles for days, hours, minutes and seconds.

const pad = (n) => String(n).padStart(2, "0");
const SAMPLE_MS = (3 * 86400 + 4 * 3600 + 25 * 60) * 1000; // the preview counts down from 3 days, 4 hours, 25 minutes

// the current time, updated every second
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export default function CountdownPost({ post, preview }) {
  const now = useNow();
  const [sampleTarget] = useState(() => Date.now() + SAMPLE_MS);
  const target = Number(post.target) || (preview ? sampleTarget : 0);

  const ms = target - now;
  const done = ms <= 0;
  const total = Math.max(0, Math.floor(ms / 1000));
  const parts = [
    String(Math.floor(total / 86400)),
    pad(Math.floor((total % 86400) / 3600)),
    pad(Math.floor((total % 3600) / 60)),
    pad(total % 60),
  ];

  return (
    <>
      <div className="cd-head">{post.title || (preview ? "Countdown" : "")}</div>
      <div className={"cd" + (done ? " done" : "")}>
        <div className="cd-tiles">
          {["days", "hours", "mins", "secs"].map((label, i) => (
            <div key={label} className="cd-unit">
              <span className="cd-n">{parts[i]}</span>
              <span className="cd-l">{label}</span>
            </div>
          ))}
        </div>
        <div className="cd-done">It's here!</div>
        {/* the date, in the viewer's own time zone */}
        {target > 0 && (
          <p className="cd-when">
            {new Date(target).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          </p>
        )}
      </div>
    </>
  );
}
