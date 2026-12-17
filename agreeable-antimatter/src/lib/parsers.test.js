// The text readers: Krillion share text, music links and song titles, and the theme/banner pickers.
import { describe, it, expect } from "vitest";
import { parseKrillion, totalPoints, tierByEmoji, TIERS, ANSWER_COUNT } from "./krillion.js";
import { parseMusicLink, isValidMusic, embedFor, cleanSongTitle } from "./music.js";
import { cleanTheme, cleanBanner, THEME_IDS, BANNER_IDS } from "./themes.js";

describe("parseKrillion", () => {
  const share = "Krillion #155 🦐\n325\n\n🐟🐟🦑🐟🐟🦑🏮";

  it("reads the day, score and seven answers", () => {
    const result = parseKrillion(share);
    expect(result.day).toBe(155);
    expect(result.score).toBe(325);
    expect(result.tiers).toEqual(["schooler", "schooler", "rare", "schooler", "schooler", "rare", "deepcut"]);
    expect(result.sum).toBe(totalPoints(result.tiers));
  });

  it("uses the answers' total when there is no score line", () => {
    const result = parseKrillion("Krillion #9\n🐟🐟🐟🐟🐟🐟🐟");
    expect(result.score).toBe(7 * 30);
  });

  it("ignores the invisible emoji-style marks some phones add", () => {
    const result = parseKrillion("Krillion #1\n🐟️🐟🐟🐟🐟🐟🌟️");
    expect(result.tiers).toHaveLength(ANSWER_COUNT);
  });

  it("returns an empty error for empty text", () => {
    expect(parseKrillion("   ")).toEqual({ error: "" });
  });

  it("asks for the day when it is missing", () => {
    expect(parseKrillion("🐟🐟🐟🐟🐟🐟🐟").error).toMatch(/day/);
  });

  it("says how many answers it found when there aren't seven", () => {
    expect(parseKrillion("Krillion #2\n🐟🐟🐟").error).toMatch(/found 3 answers/);
  });

  it("knows every tier's emoji", () => {
    for (const tier of TIERS) expect(tierByEmoji(tier.emoji)).toBe(tier);
  });
});

describe("parseMusicLink", () => {
  const VIDEO = "dQw4w9WgXcQ";
  const TRACK = "4uLU6hMCjMI75M1A2tKUQC";

  it.each([
    "https://www.youtube.com/watch?v=" + VIDEO,
    "youtube.com/watch?v=" + VIDEO + "&t=42",
    "https://youtu.be/" + VIDEO,
    "https://m.youtube.com/shorts/" + VIDEO,
    "https://music.youtube.com/watch?v=" + VIDEO,
    "https://www.youtube.com/embed/" + VIDEO,
  ])("reads the YouTube link %s", (link) => {
    expect(parseMusicLink(link)).toEqual({ provider: "youtube", kind: "video", id: VIDEO, name: "YouTube" });
  });

  it("reads Spotify links, with or without a language part", () => {
    expect(parseMusicLink("https://open.spotify.com/track/" + TRACK)).toMatchObject({ provider: "spotify", kind: "track", id: TRACK });
    expect(parseMusicLink("https://open.spotify.com/intl-de/album/" + TRACK)).toMatchObject({ kind: "album", id: TRACK });
  });

  it("turns down other sites and broken links", () => {
    expect(parseMusicLink("https://soundcloud.com/someone/song").error).toMatch(/Only YouTube and Spotify/);
    expect(parseMusicLink("https://www.youtube.com/playlist?list=PL123").error).toMatch(/couldn't find a video/);
    expect(parseMusicLink("https://open.spotify.com/artist/" + TRACK).error).toMatch(/couldn't find a song/);
    expect(parseMusicLink("http://")).toHaveProperty("error");
    expect(parseMusicLink("")).toEqual({ error: "" });
  });

  it("only builds players for music it knows how to play", () => {
    expect(isValidMusic({ provider: "youtube", kind: "video", id: VIDEO })).toBe(true);
    expect(isValidMusic({ provider: "youtube", kind: "video", id: "../evil" })).toBe(false);
    expect(isValidMusic({ provider: "vimeo", kind: "video", id: VIDEO })).toBe(false);
    expect(isValidMusic(null)).toBe(false);
    expect(embedFor({ provider: "youtube", kind: "video", id: "nope" })).toBeNull();
  });

  it("always points the player at the real site", () => {
    expect(embedFor({ provider: "youtube", kind: "video", id: VIDEO }).src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
    expect(embedFor({ provider: "spotify", kind: "track", id: TRACK })).toEqual({ src: "https://open.spotify.com/embed/track/" + TRACK, height: 80 });
    expect(embedFor({ provider: "spotify", kind: "playlist", id: TRACK }).height).toBe(152);
  });
});

describe("cleanSongTitle", () => {
  it("keeps the song name from 'Artist - Song (Official Video)'", () => {
    expect(cleanSongTitle("Rick Astley - Never Gonna Give You Up (Official Music Video)")).toBe("Never Gonna Give You Up");
  });

  it("drops the channel name and featured artists", () => {
    expect(cleanSongTitle("Charlie Daniels Band The Devil Went Down", "Charlie Daniels Band")).toBe("The Devil Went Down");
    expect(cleanSongTitle("Song Name (feat. Someone) [Lyrics]")).toBe("Song Name");
  });

  it("shortens long names to fit the label", () => {
    const title = cleanSongTitle("A".repeat(60), "", 40);
    expect(title).toHaveLength(40);
    expect(title.endsWith("…")).toBe(true);
  });

  it("throws when there is no title at all", () => {
    expect(() => cleanSongTitle("   ")).toThrow();
  });
});

describe("themes and banners", () => {
  it("keeps known choices", () => {
    for (const id of THEME_IDS) expect(cleanTheme(id)).toBe(id);
    for (const id of BANNER_IDS) expect(cleanBanner(id)).toBe(id);
  });

  it("falls back to the defaults for anything else", () => {
    expect(cleanTheme("lava")).toBe("wood");
    expect(cleanTheme(undefined)).toBe("wood");
    expect(cleanBanner("<script>")).toBe("paper");
  });
});
