/**
 * The app's icons: Lucide's (lucide.dev, ISC), drawn as they are, in a 24 by
 * 24 box with strokes of 2 and round caps and joins. Shown at 16, a stroke is
 * a pixel and a third wide, and stays crisp at any scale: it is a vector.
 */
/** Each icon's drawing, as Lucide writes it. */
const PATHS = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  bluetooth: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>',
  settings: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  out: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  // The marks of a toast: how a thing went, and one still going (it turns).
  "check-circle": '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
  "x-circle": '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  // The warning mark of the sound the earbuds play.
  warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  // The window's own buttons: a line to minimize, a square to maximize, the two of `copy` to restore, a cross to close.
  minus: '<path d="M5 12h14"/>',
  square: '<rect width="18" height="18" x="3" y="3" rx="2"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** Bounded cache of encoded SVG data URIs so repeated renders skip string assembly and URI encoding. */
const CACHE = new Map<string, string>();
const MAX_CACHE = 256;

/** An icon as an image source, `size` points square, in one color. */
export function iconSrc(name: IconName, color: string, size: number): string {
  const key = `${name}|${color}|${size}`;
  const hit = CACHE.get(key);
  if (hit !== undefined) return hit;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;
  const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  if (CACHE.size >= MAX_CACHE) CACHE.clear();
  CACHE.set(key, uri);
  return uri;
}
