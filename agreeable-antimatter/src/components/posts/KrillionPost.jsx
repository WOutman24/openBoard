import { Fragment } from "react";
import { TIERS, tierByKey, ANSWER_COUNT, totalPoints } from "../../lib/krillion.js";
import "./KrillionPost.css";

// Krillion: a "dive log" chart. Each answer is a line hanging down from the surface; the rarer the answer, the deeper it goes.
const SAMPLE_TIERS = ["schooler", "rare", "plankton", "deepcut", "schooler", "star", "rare"];
const W = 196, H = 112, TOP = 6, DEEP = 92;
const WATER = ["#d8f2fb", "#a9dcf0", "#6fb7e0", "#3b86c4"]; // darker with depth

function DiveChart({ tiers }) {
  return (
    <svg viewBox={"0 0 " + W + " " + H} className="dive-chart">
      {WATER.map((fill, i) => (
        <rect key={fill} x={0} y={TOP + (i * (H - TOP)) / 4} width={W} height={(H - TOP) / 4 + 0.5} fill={fill} />
      ))}
      {/* the surface */}
      <rect x={0} y={TOP - 2} width={W} height={3} fill="#fdfcf5" />
      {tiers.map((key, i) => {
        const tier = tierByKey(key) || TIERS[0];
        const x = 14 + i * 28;
        const length = Math.max(2, (tier.points / 100) * DEEP);
        return (
          <Fragment key={i}>
            <line x1={x} y1={TOP} x2={x} y2={TOP + length} stroke="rgba(255,255,255,0.75)" strokeWidth={2} strokeDasharray="3 3" />
            <circle cx={x} cy={TOP + length} r={tier.points ? 7 : 4} fill={tier.color} stroke="#12324f" strokeWidth={1.5} />
          </Fragment>
        );
      })}
    </svg>
  );
}

export default function KrillionPost({ post, preview }) {
  const real = post.tiers && post.tiers.length === ANSWER_COUNT;
  const tiers = real ? post.tiers : preview ? SAMPLE_TIERS : [];
  const score = real ? (post.score ?? totalPoints(tiers)) : totalPoints(tiers);
  const poster = post.authorName || (preview ? "Your name" : "");
  const hasBeaten = post.beaten !== undefined && post.beaten !== null && post.beaten !== "";
  return (
    <>
      {poster && <h3 className="post-title">{poster}</h3>}
      <div className="krill-score">
        <span className="krill-num">{score}</span>
        <span className="krill-pts">points</span>
      </div>
      <DiveChart tiers={tiers} />
      {hasBeaten && <p className="krill-beat">{"Beat " + post.beaten + "% of players"}</p>}
    </>
  );
}
