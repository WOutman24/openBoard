// Music links: turns a pasted YouTube or Spotify link into a safe embedded player.
// Only the short id is kept (never the pasted address itself). The player address is always built
// here from a known site + id, so a post can't point the player at some other page.

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const SPOTIFY_KINDS = ["track", "album", "playlist", "episode"];

// Returns { provider, kind, id, name } or { error: "message" } (error "" means nothing typed yet)
export function parseMusicLink(text) {
  const raw = String(text || "").trim();
  if (!raw) return { error: "" };

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    return { error: "That doesn't look like a link." };
  }
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, "");
  const parts = url.pathname.split("/").filter(Boolean);

  // YouTube: youtu.be/ID, youtube.com/watch?v=ID, /shorts/ID, /embed/ID, /live/ID
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    let id = "";
    if (host === "youtu.be") id = parts[0] || "";
    else if (parts[0] === "watch") id = url.searchParams.get("v") || "";
    else if (["shorts", "embed", "live"].includes(parts[0])) id = parts[1] || "";
    if (YOUTUBE_ID.test(id)) return { provider: "youtube", kind: "video", id, name: "YouTube" };
    return { error: "I couldn't find a video in that YouTube link. (Playlists aren't supported yet.)" };
  }

  // Spotify: open.spotify.com/track/ID (sometimes with /intl-xx/ in front)
  if (host === "open.spotify.com") {
    const rest = parts[0] && parts[0].startsWith("intl-") ? parts.slice(1) : parts;
    if (SPOTIFY_KINDS.includes(rest[0]) && SPOTIFY_ID.test(rest[1] || "")) {
      return { provider: "spotify", kind: rest[0], id: rest[1], name: "Spotify" };
    }
    return { error: "I couldn't find a song in that Spotify link." };
  }

  return { error: "Only YouTube and Spotify links work for now." };
}

// true if this {provider, kind, id} is one we know how to play
export function isValidMusic(music) {
  if (!music || typeof music !== "object") return false;
  if (music.provider === "youtube") return music.kind === "video" && YOUTUBE_ID.test(String(music.id));
  if (music.provider === "spotify") return SPOTIFY_KINDS.includes(music.kind) && SPOTIFY_ID.test(String(music.id));
  return false;
}

// The player's address and shape, or null if the music isn't valid
export function embedFor(music) {
  if (!isValidMusic(music)) return null;
  if (music.provider === "youtube") {
    return {
      src: "https://www.youtube-nocookie.com/embed/" + music.id + "?autoplay=1&rel=0&playsinline=1",
      height: 106, // 16:9 at the width of a post
    };
  }
  return { src: "https://open.spotify.com/embed/" + music.kind + "/" + music.id, height: music.kind === "track" ? 80 : 152 };
}

// Asks YouTube or Spotify for the name of the song, so nobody has to type it. Returns a short string.
// (This needs the internet and the site's permission; it throws if the lookup doesn't work.)
export async function fetchMusicTitle(music, maxLength = 40) {
  if (!isValidMusic(music)) throw new Error("Not a song.");
  const page = music.provider === "youtube"
    ? "https://www.youtube.com/watch?v=" + music.id
    : "https://open.spotify.com/" + music.kind + "/" + music.id;
  const endpoint = music.provider === "youtube"
    ? "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(page)
    : "https://open.spotify.com/oembed?url=" + encodeURIComponent(page);

  const response = await fetch(endpoint);
  if (!response.ok) throw new Error("Lookup failed (" + response.status + ")");
  const data = await response.json();
  return cleanSongTitle(String(data.title || ""), String(data.author_name || ""), maxLength);
}

// "Artist - Song (Official Video)" becomes "Song": the label has room for the song name, not the band.
export function cleanSongTitle(raw, author = "", maxLength = 40) {
  let title = raw.trim();
  // drop tags like "(Official Video)" or "[Lyrics]"
  title = title.replace(/\s*[(\[](official|lyric|audio|video|hd|4k|visuali[sz]er|remaster)[^)\]]*[)\]]/gi, "").trim();
  // "Artist - Song": keep what comes after the first dash (or bar)
  const split = title.match(/^(.+?)\s+[-\u2013\u2014|:]\s+(.+)$/);
  if (split) title = split[2].trim();
  // a channel name in front, like "Charlie Daniels Band The Devil Went Down..." (when there was no dash)
  else if (author && title.toLowerCase().startsWith(author.toLowerCase() + " ")) title = title.slice(author.length).trim();
  // "(feat. Someone)" is credit, not part of the name
  title = title.replace(/\s*[(\[](feat|ft)\.?[^)\]]*[)\]]/gi, "").trim();
  if (!title) title = raw.trim();
  if (!title) throw new Error("No title.");
  return title.length > maxLength ? title.slice(0, maxLength - 1).trimEnd() + "\u2026" : title;
}
