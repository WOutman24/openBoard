// A burning-paper effect for one post on the board.
//
//   burnAway(holder, { seed, x, y, tilt })  ->  a promise that finishes once the post has burned away
//
// holder: the post's element on the board (it contains the .post element)
// seed:   any text; the same seed gives the same flames and edge shape on every screen
// x, y:   where the fire starts, as fractions (0 to 1) of the post's width and height
// tilt:   the post's tilt in degrees (the flames are tilted the same way)
//
// How it works: every pixel of the post gets a "burn time" from its distance to the spot where
// the fire started, plus some noise so the edge comes out ragged. A moving threshold then sweeps
// across those numbers. Behind the threshold the paper is gone (cut out with a mask), right at it
// there is a glowing ember edge, and ahead of it the paper chars brown and black.
// Flames, smoke and sparks are drawn on a canvas on top.

const PAD = 20;       // the mask reaches this far past the post (keeps its shadow and tack)
const FX_PAD = 70;    // room around the post for flames and smoke
const BURN_MS = 2800; // how long the fire takes to cross the post
const RIM = 0.05;     // width of the glowing edge (in "burn time" units)
const CHAR = 0.07;    // how far ahead of the fire the paper chars
const SCORCH = 0.07;  // and how much further it browns
const FOLD = 26;      // the folded corner of most posts (see posts.css)

// ----- small seeded random numbers and smooth noise, so a burn looks the same for everyone -----
function hashString(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// smooth "value noise": random numbers on a grid, blended smoothly in between (0 to 1)
function makeNoise(random, size) {
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = random();
  const at = (i, j) => grid[(((j % size) + size) % size) * size + (((i % size) + size) % size)];
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

// noise at three sizes added together: big blobs plus fine ragged detail
function layered(noise, x, y) {
  return (
    0.55 * noise(x, y) +
    0.3 * noise(x * 2.1 + 7.3, y * 2.1 + 3.1) +
    0.15 * noise(x * 4.3 + 1.7, y * 4.3 + 9.2)
  );
}

const clamp01 = (n) => Math.min(1, Math.max(0, n));

function setMask(el, prop, value) {
  el.style["webkit" + prop] = value;
  el.style[prop.charAt(0).toLowerCase() + prop.slice(1)] = value;
}

export function burnAway(holder, { seed, x = 0.5, y = 0.5, tilt = 0 }) {
  return new Promise((resolve) => {
    const post = holder.querySelector(".post");
    const W = holder.offsetWidth;
    const H = holder.offsetHeight;
    if (!post || !W || !H) {
      resolve();
      return;
    }

    const random = makeRandom(hashString(seed));
    const bigNoise = makeNoise(random, 16);
    const fineNoise = makeNoise(random, 64);

    // ----- the burn time of every pixel (computed once) -----
    const mw = W + 2 * PAD;
    const mh = H + 2 * PAD;
    const ox = x * W;
    const oy = y * H;
    const far = Math.max(
      Math.hypot(ox, oy), Math.hypot(W - ox, oy),
      Math.hypot(ox, H - oy), Math.hypot(W - ox, H - oy)
    );
    const isPhoto = post.classList.contains("post-photo"); // polaroids have no folded corner
    const field = new Float32Array(mw * mh); // when each pixel catches fire
    const flicker = new Float32Array(mw * mh); // fine noise that makes the embers shimmer
    const onPaper = new Uint8Array(mw * mh); // 1 where there is really paper
    for (let j = 0; j < mh; j++) {
      for (let i = 0; i < mw; i++) {
        const px = i - PAD;
        const py = j - PAD;
        const n = layered(bigNoise, px / 34, py / 34);
        const idx = j * mw + i;
        field[idx] = (Math.hypot(px - ox, py - oy) / far) * 0.75 + (n - 0.5) * 0.55 + 0.1 + (py / H) * 0.1;
        flicker[idx] = fineNoise(px / 3, py / 3);
        const inside = px >= 0 && px < W && py >= 0 && py < H;
        onPaper[idx] = inside && (isPhoto || px + (H - py) >= FOLD) ? 1 : 0;
      }
    }

    // ----- the mask that cuts the burnt paper away, and the canvas for glow, flames and smoke -----
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = mw;
    maskCanvas.height = mh;
    const maskCtx = maskCanvas.getContext("2d");
    const maskImage = maskCtx.createImageData(mw, mh);
    const mask = maskImage.data;

    const ow = W + 2 * FX_PAD;
    const oh = H + 2 * FX_PAD;
    const fx = document.createElement("canvas");
    fx.width = ow;
    fx.height = oh;
    Object.assign(fx.style, {
      position: "absolute",
      left: -FX_PAD + "px",
      top: -FX_PAD + "px",
      width: ow + "px",
      height: oh + "px",
      pointerEvents: "none",
      zIndex: "5",
      transform: "rotate(" + tilt + "deg)",
    });
    holder.appendChild(fx);
    const fxCtx = fx.getContext("2d");
    const glowImage = fxCtx.createImageData(mw, mh);
    const glow = glowImage.data;

    setMask(post, "MaskRepeat", "no-repeat");
    setMask(post, "MaskSize", mw + "px " + mh + "px");
    setMask(post, "MaskPosition", -PAD + "px " + -PAD + "px");

    // ----- flames, smoke and sparks -----
    let particles = [];

    function spawn(progress, seconds) {
      // look for spots that are right on the burning edge
      let flames = 0;
      for (let tries = 0; tries < 50 && flames < 4; tries++) {
        const px = Math.floor(Math.random() * W);
        const py = Math.floor(Math.random() * H);
        const idx = (py + PAD) * mw + (px + PAD);
        if (!onPaper[idx]) continue;
        const d = field[idx] - progress;
        if (d < -0.03 || d > 0.012) continue;
        flames++;
        particles.push({
          kind: "flame", x: px, y: py,
          vx: (Math.random() - 0.5) * 24, vy: -(40 + Math.random() * 70),
          size: 9 + Math.random() * 12, life: 0, max: 0.45 + Math.random() * 0.45,
        });
        if (Math.random() < 0.3) {
          particles.push({
            kind: "smoke", x: px, y: py - 4,
            vx: (Math.random() - 0.3) * 18, vy: -(22 + Math.random() * 30),
            size: 7 + Math.random() * 6, life: 0, max: 1.3 + Math.random() * 1.1,
          });
        }
        if (Math.random() < 0.15) {
          particles.push({
            kind: "spark", x: px, y: py,
            vx: (Math.random() - 0.5) * 90, vy: -(70 + Math.random() * 110),
            size: 1.1 + Math.random() * 1.2, life: 0, max: 0.6 + Math.random() * 0.6,
          });
        }
      }
      if (particles.length > 320) particles = particles.slice(-320);
    }

    function stepParticles(seconds) {
      for (const q of particles) {
        q.life += seconds / q.max;
        q.x += q.vx * seconds;
        q.y += q.vy * seconds;
        if (q.kind === "spark") q.vy += 150 * seconds; // sparks arc and fall
        if (q.kind === "smoke") q.vx += (Math.random() - 0.4) * 30 * seconds; // smoke drifts
      }
      particles = particles.filter((q) => q.life < 1);
    }

    function drawParticles() {
      const cx = (q) => q.x + FX_PAD;
      const cy = (q) => q.y + FX_PAD;

      fxCtx.globalCompositeOperation = "source-over";
      for (const q of particles) {
        if (q.kind !== "smoke") continue;
        const a = 0.22 * (1 - q.life) * Math.min(1, q.life * 5);
        const r = q.size + q.life * 24;
        const g = fxCtx.createRadialGradient(cx(q), cy(q), 0, cx(q), cy(q), r);
        g.addColorStop(0, "rgba(70,66,62," + a + ")");
        g.addColorStop(1, "rgba(70,66,62,0)");
        fxCtx.fillStyle = g;
        fxCtx.fillRect(cx(q) - r, cy(q) - r, r * 2, r * 2);
      }

      fxCtx.globalCompositeOperation = "lighter"; // light adds up where flames overlap
      for (const q of particles) {
        if (q.kind === "flame") {
          const a = (1 - q.life) * 0.8;
          const r = q.size * (1 - 0.55 * q.life);
          fxCtx.save();
          fxCtx.translate(cx(q), cy(q));
          fxCtx.scale(0.7, 1.5); // taller than wide, like a flame
          const g = fxCtx.createRadialGradient(0, 0, 0, 0, 0, r);
          g.addColorStop(0, "rgba(255,238,160," + a + ")");
          g.addColorStop(0.4, "rgba(255,140,20," + a * 0.7 + ")");
          g.addColorStop(1, "rgba(200,40,0,0)");
          fxCtx.fillStyle = g;
          fxCtx.fillRect(-r, -r, r * 2, r * 2);
          fxCtx.restore();
        } else if (q.kind === "spark") {
          fxCtx.fillStyle = "rgba(255,200,90," + (1 - q.life) + ")";
          fxCtx.beginPath();
          fxCtx.arc(cx(q), cy(q), q.size, 0, Math.PI * 2);
          fxCtx.fill();
        }
      }
      fxCtx.globalCompositeOperation = "source-over";
    }

    // ----- one picture of the fire -----
    function render(progress, now) {
      const shimmerShift = (now * 0.003) % 1;
      for (let i = 0, k = 0; i < field.length; i += 1, k += 4) {
        const d = field[i] - progress; // below 0: already burnt away
        mask[k + 3] = d <= 0 ? 0 : d >= 0.02 ? 255 : (d * 12750) | 0;

        if (!onPaper[i] || d < -RIM) {
          glow[k + 3] = 0;
        } else if (d < 0.012) {
          // the glowing edge: dark red, then orange, then yellow-white, flickering
          const t = (d + RIM) / (RIM + 0.012);
          const h = Math.min(1, t * (0.55 + 0.9 * ((flicker[i] + shimmerShift) % 1)));
          if (h < 0.5) {
            const u = h * 2;
            glow[k] = 90 + 165 * u;
            glow[k + 1] = 15 + 95 * u;
            glow[k + 2] = 10 * u;
          } else {
            const u = (h - 0.5) * 2;
            glow[k] = 255;
            glow[k + 1] = 110 + 125 * u;
            glow[k + 2] = 10 + 150 * u;
          }
          glow[k + 3] = Math.min(255, h * 1.5 * 255);
        } else if (d < CHAR) {
          // charred paper ahead of the fire: brown-black, with a little orange right at the edge
          const u = (d - 0.012) / (CHAR - 0.012);
          const heat = Math.max(0, 1 - u * 5);
          glow[k] = 28 + heat * 200;
          glow[k + 1] = 14 + heat * 70;
          glow[k + 2] = 5;
          glow[k + 3] = Math.min(255, Math.pow(1 - u, 1.25) * 250 + heat * 120);
        } else if (d < CHAR + SCORCH) {
          // a brown scorch mark fading out further ahead
          const u = (d - CHAR) / SCORCH;
          glow[k] = 110;
          glow[k + 1] = 62;
          glow[k + 2] = 18;
          glow[k + 3] = 0.45 * (1 - u) * 255;
        } else {
          glow[k + 3] = 0;
        }
      }

      maskCtx.putImageData(maskImage, 0, 0);
      const url = "url(" + maskCanvas.toDataURL() + ")";
      setMask(post, "MaskImage", url);

      fxCtx.clearRect(0, 0, ow, oh);
      fxCtx.putImageData(glowImage, FX_PAD - PAD, FX_PAD - PAD);
    }

    // ----- the animation loop -----
    const END = 1.36; // when the fire has passed over every pixel
    let startedAt = null;
    let lastRender = 0;
    let lastTime = 0;

    function frame(now) {
      if (!holder.isConnected) {
        resolve(); // the post was removed while burning
        return;
      }
      if (startedAt === null) {
        startedAt = now;
        lastTime = now;
      }
      if (now - lastRender >= 32 || lastRender === 0) { // about 30 pictures a second
        const seconds = Math.min(0.08, (now - lastTime) / 1000);
        lastTime = now;
        lastRender = now;

        const t = clamp01((now - startedAt) / BURN_MS);
        const progress = -0.02 + (END + 0.02) * Math.pow(t, 1.1);

        if (progress < END - 0.05) spawn(progress, seconds);
        stepParticles(seconds);
        render(progress, now);
        drawParticles();

        if (t >= 1 && particles.length === 0) {
          post.style.opacity = "0"; // nothing is left
          fx.remove();
          resolve();
          return;
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
