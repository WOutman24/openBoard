// Makes a post look more and more crumpled as it gets older.
//
//   installCrumple()                       call once when the page loads
//   applyCrumple(holder, progress, id)     progress: 0 = brand new ... 1 = time to fall off
//
// How: a few hidden SVG filters are added to the page, from "slightly creased" to "balled up".
// Each one wobbles the paper's edges with noise and uses that same noise as a bumpy surface
// that gets lit from one side, so the creases show up as light and dark lines.
// A post just gets the filter that matches its age (and shrinks and yellows a little too).

const LEVELS = 6;  // how many steps there are between smooth and crumpled
const VARIANTS = 3; // a few different crease patterns, so posts don't all wrinkle the same way

export function installCrumple() {
  if (document.getElementById("crumple-filters")) return;

  let filters = "";
  for (let variant = 0; variant < VARIANTS; variant++) {
    for (let level = 1; level <= LEVELS; level++) {
      filters += `
        <filter id="crumple-${variant}-${level}" x="-10%" y="-10%" width="120%" height="120%"
                color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.028 0.034" numOctaves="4"
                        seed="${variant * 7 + 3}" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="${(0.4 + 0.6 * level).toFixed(1)}"
                             xChannelSelector="R" yChannelSelector="G" result="warped" />
          <feDiffuseLighting in="noise" surfaceScale="${(0.5 + 0.5 * level).toFixed(1)}"
                             diffuseConstant="1" lighting-color="#ffffff" result="light">
            <feDistantLight azimuth="225" elevation="60" />
          </feDiffuseLighting>
          <feComponentTransfer in="light" result="light2">
            <feFuncR type="linear" slope="1.15" />
            <feFuncG type="linear" slope="1.15" />
            <feFuncB type="linear" slope="1.15" />
          </feComponentTransfer>
          <feComposite in="warped" in2="light2" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" />
        </filter>`;
    }
  }

  const holder = document.createElement("div");
  holder.id = "crumple-filters";
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";
  holder.innerHTML = `<svg width="0" height="0" xmlns="http://www.w3.org/2000/svg"><defs>${filters}</defs></svg>`;
  document.body.appendChild(holder);
}

// 0 for a fresh post, then 1 to LEVELS as it ages
export function crumpleLevel(progress) {
  if (progress < 0.12) return 0;
  return Math.min(LEVELS, 1 + Math.floor((progress - 0.12) / (0.88 / LEVELS)));
}

function hashString(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

// Gives the post inside `holder` the look that matches its age. Safe to call again and again:
// nothing changes until the age moves on to the next step.
export function applyCrumple(holder, progress, id) {
  const post = holder.querySelector(".post");
  if (!post) return;

  const level = crumpleLevel(progress);
  if (holder.dataset.crumple === String(level)) return;
  holder.dataset.crumple = String(level);

  if (level === 0) {
    post.style.filter = "";
    post.style.removeProperty("--shrink");
    return;
  }
  const variant = hashString(id) % VARIANTS;
  post.style.filter =
    "url(#crumple-" + variant + "-" + level + ") " +
    "sepia(" + (level * 0.05).toFixed(2) + ") " +
    "drop-shadow(3px 5px 5px rgba(0, 0, 0, 0.35))";
  post.style.setProperty("--shrink", (1 - 0.015 * level).toFixed(3)); // paper shrinks a little as it balls up
}
