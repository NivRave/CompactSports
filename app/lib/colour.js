// T3: the primary team's colour as the app's accent, only where it stays readable.
// Light and dark surfaces from tokens.css (a test keeps them in step): bg, surface, surface-alt, on-primary.
export const THEMES = {
  light: ['#f8fafc', '#ffffff', '#e9eef6', '#ffffff'],
  dark: ['#0b1220', '#111a2e', '#1a2540', '#0b1220'],
};

const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// The first candidate readable (4.5:1) on every surface of the theme and under on-primary text; null keeps the default.
export const teamAccent = (candidates, theme) =>
  candidates.find(c => /^#[0-9a-f]{6}$/i.test(c ?? '') && THEMES[theme].every(s => contrast(c, s) >= 4.5)) ?? null;
