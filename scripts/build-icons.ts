/**
 * Draws the crescent icon (same as apps/web/public/favicon.svg) as PNGs for the
 * extension, which needs raster icons. No dependencies: a tiny PNG encoder.
 *
 *   pnpm build:icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const BG = [0x1d, 0x6a, 0x50];
const FG = [0xfa, 0xf8, 0xf3];
const SIZES = [16, 32, 48, 128];
const SUPERSAMPLE = 4;

/** Coverage (0–1) of [rounded square, crescent] at a point in a 32×32 design grid. */
function shapes(x: number, y: number): [number, number] {
  const r = 8; // corner radius
  const dx = Math.max(r - x, 0, x - (32 - r));
  const dy = Math.max(r - y, 0, y - (32 - r));
  const inSquare = dx * dx + dy * dy <= r * r ? 1 : 0;
  const inOuter = (x - 15) ** 2 + (y - 16) ** 2 <= 9 ** 2;
  const inBite = (x - 19) ** 2 + (y - 13.5) ** 2 <= 7.6 ** 2;
  return [inSquare, inOuter && !inBite ? 1 : 0];
}

function render(size: number): Buffer {
  const rows: Buffer[] = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4); // filter byte 0, then RGBA
    for (let px = 0; px < size; px++) {
      let square = 0;
      let moon = 0;
      for (let sy = 0; sy < SUPERSAMPLE; sy++) {
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          const x = ((px + (sx + 0.5) / SUPERSAMPLE) / size) * 32;
          const y = ((py + (sy + 0.5) / SUPERSAMPLE) / size) * 32;
          const [a, b] = shapes(x, y);
          square += a;
          moon += b;
        }
      }
      const n = SUPERSAMPLE * SUPERSAMPLE;
      const t = moon / n;
      const o = 1 + px * 4;
      for (let c = 0; c < 3; c++) row[o + c] = Math.round(BG[c]! * (1 - t) + FG[c]! * t);
      row[o + 3] = Math.round((square / n) * 255);
    }
    rows.push(row);
  }
  return png(size, size, Buffer.concat(rows));
}

function png(width: number, height: number, raw: Buffer): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

const out = fileURLToPath(new URL('../apps/extension/public/icons/', import.meta.url));
mkdirSync(out, { recursive: true });
for (const size of SIZES) writeFileSync(`${out}icon-${size}.png`, render(size));
console.log(`wrote ${SIZES.map((s) => `icon-${s}.png`).join(', ')}`);
