// Frame themes for boards. "wood" is the original look (no styling needed).
// The visuals live in styles/themes.css, keyed by data-theme on <main class="board">.
export const THEMES = [
  { id: "wood", name: "Wood", swatch: "linear-gradient(135deg,#7a4e2a,#3f2610)" },
  { id: "christmas", name: "Festive", swatch: "repeating-linear-gradient(135deg,#1b5e20 0 4px,#c62828 4px 8px)" },
  { id: "vines", name: "Vines", swatch: "linear-gradient(135deg,#4a3320,#3f9a3f)" },
  { id: "metal", name: "Metal", swatch: "linear-gradient(135deg,#f1f3f5,#8b9299 50%,#dfe3e6)" },
  { id: "rope", name: "Rope", swatch: "repeating-linear-gradient(55deg,#c9a063 0 3px,#8a6325 3px 5px)" },
  { id: "neon", name: "Neon", swatch: "linear-gradient(135deg,#14103a,#ff2bd6 60%,#00f0ff)" },
];
export const THEME_IDS = THEMES.map((t) => t.id);
export function cleanTheme(id) {
  return THEME_IDS.includes(id) ? id : "wood";
}
