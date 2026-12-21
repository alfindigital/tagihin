// Membuat ikon PNG tanpa dependensi: lembar faktur putih di atas hijau tua.
// Jalankan: npm run icons
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(outDir, { recursive: true });

const GREEN = [31, 91, 70];
const PAPER = [255, 253, 248];
const RED = [179, 50, 31];

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  const px = Buffer.alloc(size * size * 3);
  const set = (x, y, c) => { const i = (y * size + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const S = size;
  const box = (x0, y0, x1, y1, c) => {
    for (let y = Math.round(y0 * S); y < Math.round(y1 * S); y++)
      for (let x = Math.round(x0 * S); x < Math.round(x1 * S); x++) set(x, y, c);
  };
  box(0, 0, 1, 1, GREEN);
  box(0.30, 0.22, 0.70, 0.78, PAPER);            // lembar
  box(0.36, 0.32, 0.64, 0.36, GREEN);            // judul
  box(0.36, 0.44, 0.64, 0.47, GREEN);            // baris
  box(0.36, 0.52, 0.58, 0.55, GREEN);
  box(0.36, 0.66, 0.50, 0.71, RED);              // total
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
  writeFileSync(join(outDir, name), png(size));
  console.log('tulis', name);
}
