// Writes assets/mark.svg from the left earbud's outlines in src/lib/marks.ts. The icon says
// what the app does: a battery standing on the blue tile, its charge in the green the
// interface gives a charge that is enough (seven tenths full, at the line where it was
// measured), and the earbud of the home page's rings in it. Not part of the build: the app
// ships assets/icon.png, which is this drawing rendered (scripts/render-icon.ps1).
//   node scripts/make-icon.cjs
const fs = require("fs");
const path = require("path");

const repo = path.resolve(__dirname, "..");
const marks = fs.readFileSync(path.join(repo, "src/lib/marks.ts"), "utf8");
const block = marks.slice(marks.indexOf("export const LEFT: Drawing"), marks.indexOf("export const RIGHT: Drawing"));
const paths = [...block.matchAll(/^\s+"(M[^"]+)",$/gm)].map((match) => match[1]);
if (paths.length !== 3) throw new Error(`the left earbud's three paths were not all found (${paths.length})`);

// The earbud's ink, as marks.ts measured it off the icon: 44.365 by 59.44 in the icon's units.
const ink = { x: (3.041 + 47.406) / 2, y: (10.59 + 70.03) / 2, h: 70.03 - 10.59 };
// 520 of the battery's 772: the same room above it as below, for the charge's line to show past its head.
const scale = 520 / ink.h;
const x = 512 - ink.x * scale;
const y = 528 - ink.y * scale;

// The battery: its terminal, its cell, and in the cell the charge from the line three tenths down.
const CELL = { x: 202, y: 160, w: 620, h: 772 };
const line = CELL.y + 0.3 * CELL.h;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <!-- The app's icon: a battery seven tenths full, the earbud of the home page's rings in it. The earbud is
       "airpods pro" by Jerry Cannary, from Noun Project, CC BY 3.0 (THIRD_PARTY_NOTICES.md); its outlines
       are the ones src/lib/marks.ts keeps. -->
  <defs>
    <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#93c0ff"/>
      <stop offset="1" stop-color="#629cff"/>
    </linearGradient>
    <linearGradient id="navy" x1="0" y1="0" x2="0.75" y2="1">
      <stop offset="0" stop-color="#214070"/>
      <stop offset="0.3" stop-color="#1d3660"/>
      <stop offset="0.65" stop-color="#16294f"/>
      <stop offset="1" stop-color="#0f1b34"/>
    </linearGradient>
    <linearGradient id="charge" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#2fb85a"/>
      <stop offset="1" stop-color="#1f9643"/>
    </linearGradient>
    <linearGradient id="shell" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fdfdfe"/>
      <stop offset="1" stop-color="#d8dee9"/>
    </linearGradient>
    <clipPath id="cell"><rect x="${CELL.x}" y="${CELL.y}" width="${CELL.w}" height="${CELL.h}" rx="150"/></clipPath>
  </defs>
  <rect width="1024" height="1024" rx="214" fill="url(#tile)"/>
  <rect x="412" y="92" width="200" height="120" rx="34" fill="url(#navy)"/>
  <rect x="${CELL.x}" y="${CELL.y}" width="${CELL.w}" height="${CELL.h}" rx="150" fill="url(#navy)"/>
  <g clip-path="url(#cell)">
    <rect x="${CELL.x}" y="${line}" width="${CELL.w}" height="${CELL.h + CELL.y - line + 2}" fill="url(#charge)"/>
    <rect x="${CELL.x}" y="${line - 8}" width="${CELL.w}" height="16" fill="#8af0ab" fill-opacity="0.9"/>
  </g>
  <g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)})">
${paths.map((d) => `    <path fill="url(#shell)" fill-rule="evenodd" d="${d}"/>`).join("\n")}
  </g>
</svg>
`;
fs.writeFileSync(path.join(repo, "assets/mark.svg"), svg);
console.log(`wrote assets/mark.svg: earbud at translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale ${scale.toFixed(3)}, the charge's line at y ${line.toFixed(1)}`);
