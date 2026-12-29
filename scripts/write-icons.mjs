/**
 * アイコンを作り直す: npm run icons
 * 絵はこのファイルの SVG が元。PNG は Chrome の canvas で書き出す（追加パッケージなし）。
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME =
  process.env.CHROME_PATH ??
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const INK = '#143F30';
const RED = '#C44747';
const GOLD = '#F2B84B';

const at = (x, y, scale) => `transform="translate(${x} ${y}) scale(${scale})"`;
const spade = (x, y, scale, fill) =>
  `<path ${at(x, y, scale)} fill="${fill}" d="M0-50C8-34 46-14 46 14C46 34 30 44 16 42C10 41 6 38 4 34C5 46 9 54 16 60H-16C-9 54-5 46-4 34C-6 38-10 41-16 42C-30 44-46 34-46 14C-46-14-8-34 0-50Z"/>`;
const heart = (x, y, scale, fill) =>
  `<path ${at(x, y, scale)} fill="${fill}" d="M0 52C-10 36-50 14-50-14C-50-34-36-46-22-46C-11-46-3-40 0-31C3-40 11-46 22-46C36-46 50-34 50-14C50 14 10 36 0 52Z"/>`;
const diamond = (x, y, scale, fill) =>
  `<path ${at(x, y, scale)} fill="${fill}" d="M0-54L40 0L0 54L-40 0Z"/>`;
const club = (x, y, scale, fill) =>
  `<g ${at(x, y, scale)} fill="${fill}"><circle cy="-26" r="23"/><circle cx="-25" cy="10" r="23"/><circle cx="25" cy="10" r="23"/><path d="M-6-10H6C5 30 9 46 18 56H-18C-9 46-5 30-6-10Z"/></g>`;

const FELT = '#1B5440';
const FELT_LIGHT = '#27705A';

/** 背景。ホームのカードと同じ、卓の楕円を敷く（グラデーションは PNG が重くなるので使わない）。 */
const table = `<ellipse cx="256" cy="250" rx="292" ry="196" fill="${FELT_LIGHT}"/>`;

/** ポットを表すチップ。 */
function chip(cx, cy, r) {
  const notches = Array.from(
    { length: 8 },
    (_, i) =>
      `<rect x="${-r * 0.13}" y="${-r}" width="${r * 0.26}" height="${r * 0.24}" transform="rotate(${i * 45})"/>`,
  ).join('');
  return `<g transform="translate(${cx} ${cy})"><circle r="${r * 1.1}" fill="${INK}"/><circle r="${r}" fill="${GOLD}"/><clipPath id="edge"><circle r="${r}"/></clipPath><g clip-path="url(#edge)" fill="#fff">${notches}</g><circle r="${r * 0.64}" fill="${INK}"/></g>${spade(cx, cy - 2, r * 0.0084, '#fff')}`;
}

/** オマハの手札 4 枚。 */
function hand() {
  const suits = [spade, heart, club, diamond];
  return [-27, -9, 9, 27]
    .map(
      (angle, i) =>
        `<g transform="rotate(${angle} 256 470)"><rect x="190" y="92" width="132" height="200" rx="20" fill="#fff" stroke="${INK}" stroke-width="9"/>${suits[i](227, 138, 0.5, i % 2 === 1 ? RED : INK)}</g>`,
    )
    .join('');
}

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${body}</svg>`;
const art = `${hand()}${chip(256, 350, 104)}`;
const background = `<rect width="512" height="512" fill="${FELT}"/>${table}`;

const full = svg(background + art);
// Android は中央の円（直径 80%）の外が切れることがある
const maskable = svg(
  `${background}<g transform="translate(256 256) scale(0.76) translate(-256 -272)">${art}</g>`,
);
// タブは 16px まで縮むので、チップだけにする
const favicon = svg(
  `<rect width="512" height="512" rx="112" fill="${FELT_LIGHT}"/>${chip(256, 256, 200)}`,
);

/** SVG を指定サイズの PNG にする。 */
function render(source, size) {
  const dir = mkdtempSync(join(tmpdir(), 'plo-icon-'));
  const page = join(dir, 'icon.html');
  const uri = `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
  writeFileSync(
    page,
    `<body><script>const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=${size};const x=c.getContext('2d',{alpha:false});x.imageSmoothingQuality='high';x.drawImage(i,0,0,${size},${size});document.body.textContent=c.toDataURL('image/png')};i.src='${uri}'</script></body>`,
  );
  const dom = execFileSync(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--virtual-time-budget=2000',
      `--user-data-dir=${join(dir, 'profile')}`,
      '--dump-dom',
      pathToFileURL(page).href,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const data = /data:image\/png;base64,([A-Za-z0-9+/=]+)<\/body>/.exec(
    dom,
  )?.[1];
  if (!data) throw new Error(`failed to render ${size}px icon`);
  return Buffer.from(data, 'base64');
}

const files = {
  'favicon.svg': favicon,
  'icon-192.png': render(full, 192),
  'icon-512.png': render(full, 512),
  'icon-maskable-512.png': render(maskable, 512),
  'apple-touch-icon.png': render(full, 180),
};
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(PUBLIC, name), content);
  console.log(name, content.length);
}
