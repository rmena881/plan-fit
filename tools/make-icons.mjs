// Genera los iconos PWA (mancuerna verde/morada + chispa dorada) sin dependencias.
// Uso: node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---- encoder PNG mínimo (RGBA, sin filtro) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = buf => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- dibujo en lienzo virtual 512×512 ----
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const BG = hex('#0d1117'), GREEN = hex('#3fb950'), PURPLE = hex('#bc8cff'), GOLD = hex('#e3b341');

const RECTS = [
  [96, 236, 320, 40, GREEN],   // barra
  [140, 150, 52, 212, GREEN],  // disco interior izq
  [320, 150, 52, 212, GREEN],  // disco interior dcha
  [80, 184, 44, 144, PURPLE],  // disco exterior izq
  [388, 184, 44, 144, PURPLE], // disco exterior dcha
];
const SPARK = { cx: 428, cy: 100, r: 30, color: GOLD }; // chispa de racha

function colorAt(vx, vy) {
  const dx = vx - SPARK.cx, dy = vy - SPARK.cy;
  if (dx * dx + dy * dy <= SPARK.r * SPARK.r) return SPARK.color;
  for (const [x, y, w, h, c] of RECTS) {
    if (vx >= x && vx < x + w && vy >= y && vy < y + h) {
      // esquinas redondeadas (radio 12 en espacio virtual)
      const r = 12;
      const cx = Math.max(x + r, Math.min(vx, x + w - r));
      const cy = Math.max(y + r, Math.min(vy, y + h - r));
      const ddx = vx - cx, ddy = vy - cy;
      if (ddx * ddx + ddy * ddy <= r * r || (vx >= x + r && vx < x + w - r) || (vy >= y + r && vy < y + h - r)) return c;
    }
  }
  return BG;
}

function makeIcon(size, path, pad) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = (512 * (1 + 2 * pad)) / size;
  const off = -512 * pad;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = colorAt(off + x * scale, off + y * scale);
      const i = (y * size + x) * 4;
      rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
    }
  }
  writeFileSync(path, encodePNG(size, size, rgba));
  console.log('OK', path);
}

mkdirSync(join(root, 'icons'), { recursive: true });
makeIcon(192, join(root, 'icons', 'icon-192.png'), 0);
makeIcon(512, join(root, 'icons', 'icon-512.png'), 0);
makeIcon(512, join(root, 'icons', 'icon-maskable-512.png'), 0.14);
