// Generates the CrossView Studio app icon (PNG + multi-size ICO) with no
// external dependency: the mark is rasterized in pure JS and PNG-encoded
// with zlib, then packed into a Windows icon container.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 24, 32, 48, 64, 128, 256];

// ---- geometry helpers ----
const roundRect = (x, y, w, h, r) => ({
  contains(px, py) {
    const cx = Math.max(x + r, Math.min(px, x + w - r));
    const cy = Math.max(y + r, Math.min(py, y + h - r));
    return (px - cx) ** 2 + (py - cy) ** 2 <= r * r && px >= x && px <= x + w && py >= y && py <= y + h;
  },
});

function hex(c) {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

// Layers are drawn back to front. Coordinates are in a 32x32 design space.
function buildLayers() {
  const blue = hex('#3279f9');
  const white = hex('#f2f2f4');
  const black = hex('#070709');
  return [
    { shape: roundRect(2, 6, 14, 22, 3.5), color: blue },
    { shape: roundRect(5, 10, 8, 1.8, 0.9), color: black },
    { shape: roundRect(5, 14, 8, 1.8, 0.9), color: black },
    { shape: roundRect(5, 18, 5, 1.8, 0.9), color: black },
    { shape: roundRect(16, 3, 14, 22, 3.5), color: white },
    { shape: roundRect(19, 7.5, 8, 1.8, 0.9), color: black },
    { shape: roundRect(19, 11.5, 8, 1.8, 0.9), color: black },
    { shape: roundRect(19, 15.5, 5, 1.8, 0.9), color: black },
    { shape: roundRect(2, 27.2, 28, 1.6, 0.8), color: blue },
  ];
}

const layers = buildLayers();

/** Renders one icon size to RGBA pixels using 4x4 supersampling. */
function render(size) {
  const scale = size / 32;
  const pixels = Buffer.alloc(size * size * 4);
  const SS = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / scale;
          const y = (py + (sy + 0.5) / SS) / scale;
          let hit = null;
          for (const layer of layers) if (layer.shape.contains(x, y)) hit = layer;
          if (hit) {
            r += hit.color[0];
            g += hit.color[1];
            b += hit.color[2];
            a += 1;
          }
        }
      }
      const samples = SS * SS;
      const offset = (py * size + px) * 4;
      if (a > 0) {
        pixels[offset] = Math.round(r / a);
        pixels[offset + 1] = Math.round(g / a);
        pixels[offset + 2] = Math.round(b / a);
        pixels[offset + 3] = Math.round((a / samples) * 255);
      }
    }
  }
  return pixels;
}

// ---- PNG encoding ----
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- ICO container ----
function encodeIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

// ---- main ----
const outDir = path.resolve('build');
fs.mkdirSync(outDir, { recursive: true });
const images = SIZES.map((size) => ({ size, png: encodePng(size, render(size)) }));
for (const { size, png } of images) {
  if (size === 256) fs.writeFileSync(path.join(outDir, 'icon.png'), png);
  if (size === 512) fs.writeFileSync(path.join(outDir, 'icon@2x.png'), png);
}
fs.writeFileSync(path.join(outDir, 'icon.ico'), encodeIco(images));
console.log(`Icônes générées dans build/ (${SIZES.join(', ')} px)`);
