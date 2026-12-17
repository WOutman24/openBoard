// Plays the music on a cassette without showing any player.
// The YouTube or Spotify player is created out of sight (see makeHost) and controlled with their
// own scripts. Only one song plays at a time, and every cassette on the page whose song is playing
// gets the class "playing" (CSS spins its reels).

let current = null;  // { stop() } for the song that is playing
let playingKey = ""; // which post is playing ("preview" on the create page)

function paint() {
  document.querySelectorAll(".cassette").forEach((tape) => {
    tape.classList.toggle("playing", playingKey !== "" && tape.dataset.key === playingKey);
  });
}

export const isPlaying = (key) => playingKey !== "" && playingKey === key;

export function stopMusic() {
  if (current) current.stop();
  current = null;
  playingKey = "";
  paint();
}

// stop the music if it belongs to this post (used when the post is deleted)
export function stopMusicFor(key) {
  if (isPlaying(key)) stopMusic();
}

// Starts this cassette's song, or stops it if it is already playing. onProblem(message) is called if it can't play.
export async function toggleMusic(key, music, onProblem) {
  if (isPlaying(key)) {
    stopMusic();
    return;
  }
  stopMusic();
  playingKey = key;
  paint(); // the reels start turning right away

  const giveUp = (message) => {
    if (playingKey === key) stopMusic();
    if (onProblem) onProblem(message);
  };
  try {
    const handle = await start(music, () => { if (playingKey === key) stopMusic(); }, giveUp);
    if (playingKey !== key) { // stopped or switched while it was starting
      handle.stop();
      return;
    }
    current = handle;
  } catch (e) {
    console.error("Couldn't start the music:", e);
    giveUp("Can't play that one");
  }
}

// A box for the hidden player. It is "on screen" but see-through and behind the page: some players refuse
// to start if they are display:none or off the page.
function makeHost() {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;right:0;bottom:0;width:240px;height:240px;opacity:0.01;pointer-events:none;z-index:-1;overflow:hidden;";
  document.body.appendChild(host);
  return host;
}

function loadScript(src, ready) {
  return new Promise((resolve, reject) => {
    if (ready()) return resolve();
    const script = document.createElement("script");
    script.src = src;
    script.onerror = () => reject(new Error("Couldn't load " + src));
    script.onload = () => {
      // some of these scripts finish setting up a moment after loading
      const started = Date.now();
      const check = () => (ready() ? resolve() : Date.now() - started > 8000 ? reject(new Error("Player script never got ready")) : setTimeout(check, 50));
      check();
    };
    document.head.appendChild(script);
  });
}

function start(music, onEnd, onProblem) {
  return music.provider === "youtube" ? startYouTube(music, onEnd, onProblem) : startSpotify(music, onEnd, onProblem);
}

// ---------- YouTube ----------
const YT_ERRORS = {
  2: "Can't play that one",
  5: "Can't play that one",
  100: "That video is gone",
  101: "Its owner blocks playing it here",
  150: "Its owner blocks playing it here",
};

async function startYouTube(music, onEnd, onProblem) {
  await loadScript("https://www.youtube.com/iframe_api", () => window.YT && window.YT.Player);
  return new Promise((resolve, reject) => {
    const host = makeHost();
    const slot = document.createElement("div");
    host.appendChild(slot);
    let player = null;
    const handle = {
      stop() {
        try { player && player.destroy(); } catch {}
        host.remove();
      },
    };
    const timer = setTimeout(() => { handle.stop(); reject(new Error("YouTube didn't answer")); }, 12000);
    player = new window.YT.Player(slot, {
      width: 240,
      height: 240,
      videoId: music.id,
      playerVars: { autoplay: 1, controls: 0, playsinline: 1, rel: 0 },
      events: {
        onReady: (e) => {
          clearTimeout(timer);
          e.target.playVideo();
          resolve(handle);
        },
        onStateChange: (e) => { if (e.data === 0) onEnd(); }, // 0 = the song finished
        onError: (e) => {
          clearTimeout(timer);
          handle.stop();
          onProblem(YT_ERRORS[e.data] || "Can't play that one");
          reject(new Error("YouTube error " + e.data));
        },
      },
    });
  });
}

// ---------- Spotify ----------
// Spotify's player script is loaded once. Each song gets one hidden player that is kept and reused: stopping
// only pauses it, and playing again starts it over from the beginning. (Taking players down and building
// new ones each time was what made the second play go silent.)
let spotifyApi = null;
function loadSpotify() {
  if (spotifyApi) return spotifyApi;
  spotifyApi = new Promise((resolve, reject) => {
    const giveUpTimer = setTimeout(() => { spotifyApi = null; reject(new Error("Spotify didn't answer")); }, 12000);
    window.onSpotifyIframeApiReady = (api) => {
      clearTimeout(giveUpTimer); // it answered, so don't treat it as failed later
      resolve(api);
    };
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = () => { clearTimeout(giveUpTimer); spotifyApi = null; reject(new Error("Couldn't load Spotify")); };
    document.head.appendChild(script);
  });
  return spotifyApi;
}

const spotifyPlayers = new Map(); // song address -> its hidden player

function spotifyPlayerFor(api, uri) {
  const existing = spotifyPlayers.get(uri);
  if (existing) return existing.ready;

  // only one hidden player is kept: drop the one for the previous song
  for (const [key, old] of spotifyPlayers) {
    try { old.controller && old.controller.destroy(); } catch {}
    old.host.remove();
    spotifyPlayers.delete(key);
  }

  const host = makeHost();
  const slot = document.createElement("div");
  host.appendChild(slot);
  const player = { host, controller: null, session: null, ready: null };
  player.ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Spotify didn't answer")), 12000);
    api.createController(slot, { uri, width: 240, height: 152 }, (controller) => {
      player.controller = controller;
      controller.addListener("ready", () => {
        clearTimeout(timer);
        resolve(player);
      });
      // whoever is playing right now (the "session") hears about it
      controller.addListener("playback_update", (e) => player.session && player.session.update(e.data || {}));
      controller.addListener("account_error", () => player.session && player.session.problem("Spotify says no"));
    });
  });
  player.ready.catch(() => {
    // a player that never got ready is thrown away so the next try builds a fresh one
    host.remove();
    if (spotifyPlayers.get(uri) === player) spotifyPlayers.delete(uri);
  });
  spotifyPlayers.set(uri, player);
  return player.ready;
}

async function startSpotify(music, onEnd, onProblem) {
  const api = await loadSpotify();
  const uri = "spotify:" + music.kind + ":" + music.id;
  const player = await spotifyPlayerFor(api, uri);
  const controller = player.controller;

  const session = { stopped: false, heardPlaying: false, lastUpdate: Date.now(), state: {}, rewinding: false, reloaded: false, problem: onProblem };
  player.session = session;
  const began = Date.now();

  // Spotify plays only a 30 second preview unless you're logged in to Spotify, and then it stops.
  // The tape should keep going, so when the song ends we start it again from the beginning.
  function rewind() {
    if (session.stopped || session.rewinding) return;
    session.rewinding = true;
    try { controller.seek(0); } catch {}
    setTimeout(() => { if (!session.stopped) try { controller.play(); } catch {} }, 250);
    setTimeout(() => {
      session.rewinding = false;
      if (session.stopped) return;
      if (session.state.isPaused) { // still not playing: load the song again from scratch
        try { controller.loadUri(uri); } catch {}
        setTimeout(() => { if (!session.stopped) try { controller.play(); } catch {} }, 600);
      }
    }, 1800);
  }

  session.update = (state) => {
    session.state = state;
    session.lastUpdate = Date.now();
    if (!state.isPaused && !state.isBuffering) session.heardPlaying = true;
    const atEnd = state.duration > 0 && state.position >= state.duration - 400;
    const paused = state.isPaused && !state.isBuffering && session.heardPlaying;
    if (atEnd || paused) rewind();
  };

  const watchdog = setInterval(() => {
    if (session.stopped) return;
    const waited = Date.now() - began;
    if (session.heardPlaying) {
      // updates stopped coming while it should be playing: it ended without telling us
      if (Date.now() - session.lastUpdate > 2500) rewind();
      return;
    }
    if (waited > 5000 && !session.reloaded) { // no sound yet: load it again once
      session.reloaded = true;
      try { controller.loadUri(uri); } catch {}
      setTimeout(() => { if (!session.stopped) try { controller.play(); } catch {} }, 600);
    }
    if (waited > 12000) { // still nothing: say so instead of spinning forever
      handle.stop();
      onProblem("Can't play that one");
    }
  }, 1000);

  const handle = {
    stop() {
      session.stopped = true;
      clearInterval(watchdog);
      if (player.session === session) player.session = null;
      try { controller.pause(); } catch {} // the player stays, ready for the next play
    },
  };

  try { controller.seek(0); } catch {} // Spotify remembers where it stopped last time, so start over
  controller.play();
  return handle;
}
