// Krillion results: what each emoji in the share text means, and how to read the text.
// A shared result looks like:
//   Krillion #155 🦐
//   325
//
//   🐟🐟🦑🐟🐟🦑🏮
// Each emoji is one of the 7 answers; the emoji says how rare the answer was.

export const TIERS = [
  { key: "none",      emoji: "⬛", name: "No answer",       points: 0,   color: "#fdfcf5" },
  { key: "plankton",  emoji: "🫧", name: "Plankton",        points: 10,  color: "#9e9e9e" },
  { key: "tooclever", emoji: "🤡", name: "Too clever",      points: 15,  color: "#f28c1c" },
  { key: "schooler",  emoji: "🐟", name: "Schooler",        points: 30,  color: "#2f80ed" },
  { key: "rare",      emoji: "🦑", name: "Rare",            points: 60,  color: "#d32f2f" },
  { key: "deepcut",   emoji: "🏮", name: "Deep cut",        points: 85,  color: "#8e44ad" },
  { key: "star",      emoji: "🌟", name: "One in a Krillion", points: 100, color: "#ffd400" },
];

export const ANSWER_COUNT = 7;

export const tierByKey = (key) => TIERS.find((t) => t.key === key);
export const tierByEmoji = (emoji) => TIERS.find((t) => t.emoji === emoji);

export function totalPoints(tierKeys) {
  return tierKeys.reduce((sum, key) => sum + (tierByKey(key)?.points || 0), 0);
}

// Reads pasted share text. Returns { day, score, tiers } or { error: "message" }.
export function parseKrillion(text) {
  const raw = String(text || "");
  if (!raw.trim()) return { error: "" };

  const dayMatch = raw.match(/#\s*(\d{1,6})/);
  if (!dayMatch) return { error: "I can't find the day (like #155). Paste the whole share text." };

  // the score is a line that is only digits
  const scoreMatch = raw.match(/^\s*(\d{1,4})\s*$/m);

  // the answers are the emojis; skip spaces and the invisible "emoji style" marks
  const lines = raw.split(/\r?\n/).filter((l) => !l.includes("#"));
  const symbols = Array.from(lines.join("").replace(/[\s\uFE0E\uFE0F\u200D]/g, ""));
  const tiers = [];
  for (const symbol of symbols) {
    const tier = tierByEmoji(symbol);
    if (tier) tiers.push(tier.key);
  }
  if (tiers.length !== ANSWER_COUNT) {
    return { error: "I found " + tiers.length + " answers but Krillion has " + ANSWER_COUNT + ". Paste the whole share text." };
  }

  const sum = totalPoints(tiers);
  return { day: Number(dayMatch[1]), score: scoreMatch ? Number(scoreMatch[1]) : sum, tiers, sum };
}
