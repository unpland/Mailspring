/* eslint-env node */
// Draws the app icon and writes every copy the builds use. Run it after changing the artwork:
//   node scripts/render-app-icon.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const APP = path.join(__dirname, '..', 'app');
const RESOURCES = path.join(APP, 'build', 'resources');
const MAC_ICON = path.join(RESOURCES, 'mac', 'mailspring.icon');

const RED = '#ff5a50';
const CYAN = '#5ef6ff';
const SIZE = 1024;

// Thin details turn to noise at small sizes, so those get a larger, heavier mark on a plain ground.
const LARGE = { left: 152, top: 268, stroke: 60, cut: 150, gap: 26, foldY: 566, foldHeight: 96 };
const SMALL = { left: 112, top: 232, stroke: 78, cut: 170, gap: 32, foldY: 560, foldHeight: 120 };
const SMALL_MAX_PIXELS = 40;

function framePath({ left, top, stroke, cut }) {
  const right = SIZE - left;
  const bottom = SIZE - top;
  // Keeps the stroke equally thick along the 45 degree cut.
  const innerCut = cut - stroke * (2 - Math.SQRT2);
  const [l, t, r, b] = [left + stroke, top + stroke, right - stroke, bottom - stroke];
  return (
    `M${left} ${top}H${right}V${bottom - cut}L${right - cut} ${bottom}H${left}Z` +
    `M${l} ${t}V${b}H${r - innerCut}L${r} ${b - innerCut}V${t}Z`
  );
}

function foldPath({ left, top, stroke, gap, foldY, foldHeight }) {
  const l = left + stroke + gap;
  const r = SIZE - l;
  const t = top + stroke + gap;
  return (
    `M${l} ${t}L${SIZE / 2} ${foldY}L${r} ${t}V${t + foldHeight}` +
    `L${SIZE / 2} ${foldY + foldHeight}L${l} ${t + foldHeight}Z`
  );
}

const frame = (shape) => `<path fill="${RED}" fill-rule="evenodd" d="${framePath(shape)}"/>`;
const fold = (shape) => `<path fill="${CYAN}" d="${foldPath(shape)}"/>`;
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>\n`;

function grid() {
  let d = '';
  for (let i = 64; i < SIZE; i += 128) d += `M${i} 0V${SIZE}M0 ${i}H${SIZE}`;
  return `<path d="${d}" stroke="#7a2a28" stroke-width="3" opacity=".5"/>`;
}

function glow(shape) {
  return `
    <defs>
      <radialGradient id="haze">
        <stop stop-color="${RED}" stop-opacity=".24"/>
        <stop offset="1" stop-color="${RED}" stop-opacity="0"/>
      </radialGradient>
      <filter id="blur" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="26"/>
      </filter>
    </defs>
    <circle cx="512" cy="512" r="500" fill="url(#haze)"/>
    <g filter="url(#blur)" opacity=".75">${frame(shape)}${fold(shape)}</g>`;
}

function fullBleed(small) {
  const shape = small ? SMALL : LARGE;
  return `
    <defs>
      <linearGradient id="ground" x2="0" y2="1">
        <stop stop-color="#1c0a0c"/><stop offset="1" stop-color="#070405"/>
      </linearGradient>
    </defs>
    <rect width="${SIZE}" height="${SIZE}" fill="url(#ground)"/>
    ${small ? '' : grid()}${glow(shape)}${frame(shape)}${fold(shape)}`;
}

// `margin` is the empty border around the tile. macOS icon files need 100 of 1024.
function tile(small, margin, radius) {
  const side = SIZE - margin * 2;
  return svg(`
    <defs>
      <clipPath id="tile"><rect width="${SIZE}" height="${SIZE}" rx="${radius}"/></clipPath>
      <filter id="drop" x="-10%" y="-10%" width="120%" height="125%">
        <feDropShadow dy="12" stdDeviation="14" flood-opacity=".35"/>
      </filter>
    </defs>
    <g ${margin >= 50 ? 'filter="url(#drop)"' : ''}>
      <g transform="translate(${margin} ${margin}) scale(${side / SIZE})">
        <g clip-path="url(#tile)">${fullBleed(small)}</g>
        <rect x="5" y="5" width="${SIZE - 10}" height="${SIZE - 10}" rx="${Math.max(0, radius - 5)}"
          fill="none" stroke="#6b2523" stroke-width="10"/>
      </g>
    </g>`);
}

function icns(images) {
  const chunks = images.map(([type, png]) => {
    const header = Buffer.alloc(8);
    header.write(type, 0, 'ascii');
    header.writeUInt32BE(png.length + 8, 4);
    return Buffer.concat([header, png]);
  });
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 'ascii');
  header.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([header, body]);
}

function ico(images) {
  const directory = Buffer.alloc(6 + images.length * 16);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  images.forEach(([size, png], i) => {
    const entry = 6 + i * 16;
    directory.writeUInt8(size % 256, entry);
    directory.writeUInt8(size % 256, entry + 1);
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([directory, ...images.map(([, png]) => png)]);
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const render = async (markup, pixels) => {
    await page.setViewportSize({ width: pixels, height: pixels });
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${markup}`);
    return page.screenshot({ omitBackground: true });
  };
  const renderTile = (pixels, { margin = 0, radius = 230 } = {}) =>
    render(tile(pixels <= SMALL_MAX_PIXELS, margin, radius), pixels);
  const renderAll = async (sizes, options) => {
    const images = [];
    for (const size of sizes) images.push([size, await renderTile(size, options)]);
    return images;
  };

  const macTile = { margin: 100 };
  const macTypes = [
    ['ic11', 32],
    ['ic12', 64],
    ['ic07', 128],
    ['ic13', 256],
    ['ic08', 256],
    ['ic14', 512],
    ['ic09', 512],
    ['ic10', 1024],
  ];
  const macImages = [];
  for (const [type, pixels] of macTypes) macImages.push([type, await renderTile(pixels, macTile)]);
  fs.writeFileSync(path.join(RESOURCES, 'mac', 'mailspring.icns'), icns(macImages));

  // macOS 26 and later use this one. The system adds the ground (icon.json) and the rounded shape.
  const assets = path.join(MAC_ICON, 'Assets');
  fs.writeFileSync(path.join(assets, 'Fold.svg'), svg(fold(LARGE)));
  fs.writeFileSync(path.join(assets, 'Frame.svg'), svg(frame(LARGE)));
  fs.writeFileSync(path.join(assets, 'Glow.png'), await render(svg(grid() + glow(LARGE)), SIZE));

  const win = path.join(RESOURCES, 'win');
  const square = { radius: 60 };
  fs.writeFileSync(
    path.join(win, 'mailspring-square.ico'),
    ico(await renderAll([16, 24, 32, 40, 48, 64, 96, 128, 256], square))
  );
  fs.writeFileSync(
    path.join(win, 'mailspring.ico'),
    ico(await renderAll([16, 32, 48, 64, 128, 256]))
  );
  for (const size of [75, 150]) {
    const png = await render(svg(fullBleed(false)), size);
    fs.writeFileSync(path.join(win, `mailspring-${size}px.png`), png);
  }

  const padded = { margin: 50 };
  for (const [size, png] of await renderAll([16, 32, 64, 128, 256, 512], padded)) {
    fs.writeFileSync(path.join(RESOURCES, 'linux', 'icons', `${size}.png`), png);
    if (size === 512) fs.writeFileSync(path.join(APP, 'static', 'images', 'mailspring.png'), png);
  }

  await browser.close();
}

main();
