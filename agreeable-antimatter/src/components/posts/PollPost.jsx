import "./PollPost.css";

// Poll: a gold star sticker for each vote. They overlap and pile up along each choice's row like a bar graph.

const STARS_WIDTH = 152; // room for stars; they squeeze closer together as the pile grows
const STAR = 20;

function StarSticker({ option, index, left }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="poll-star"
      style={{
        transform: "rotate(" + (((index * 47 + option * 19) % 40) - 20) + "deg)", // each sticker is stuck on a little crooked
        top: ((index * 5 + option * 3) % 5) - 2 + "px",
        left: left + "px",
      }}
    >
      <polygon
        points="12,1.8 15,8.6 22.4,9.3 16.8,14.2 18.5,21.5 12,17.7 5.5,21.5 7.2,14.2 1.6,9.3 9,8.6"
        fill="#ffd400"
        stroke="#c27a00"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function PollPost({ post, preview, viewerId }) {
  let options = (post.options || post.items || []).filter((t) => String(t).trim());
  if (options.length === 0 && preview) options = ["Choice 1", "Choice 2"];

  const votes = post.votes || {};
  const counts = options.map(() => 0);
  Object.values(votes).forEach((choice) => {
    if (counts[choice] !== undefined) counts[choice]++;
  });
  const mine = viewerId ? votes[viewerId] : undefined;
  const total = counts.reduce((a, b) => a + b, 0);

  return (
    <>
      <h3 className="post-title">{post.title || (preview ? "Question?" : "")}</h3>
      {options.map((text, i) => {
        const step = counts[i] > 1 ? Math.min(STAR, (STARS_WIDTH - STAR) / (counts[i] - 1)) : 0;
        return (
          <button key={i} type="button" className={"poll-opt" + (mine === i ? " mine" : "")} data-option={i}>
            <span className="poll-label">{(mine === i ? "✓ " : "") + text}</span>
            <div className="poll-line">
              <div className="poll-pile">
                {Array.from({ length: counts[i] }, (_, v) => (
                  <StarSticker key={v} option={i} index={v} left={v * step} />
                ))}
              </div>
              <span className="poll-count">{counts[i]}</span>
            </div>
          </button>
        );
      })}
      <p className="poll-total">
        {total + (total === 1 ? " vote" : " votes") + (mine === undefined ? "" : " · you voted")}
      </p>
    </>
  );
}
