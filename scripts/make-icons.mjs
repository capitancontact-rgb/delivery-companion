// Genera los iconos PNG sin dependencias: una bolsa de reparto con un bocadillo de diálogo.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const BG = [6, 38, 45];
const MINT = [94, 234, 212];
const WHITE = [255, 255, 255];

// Distancia con signo a un rectángulo redondeado (coordenadas 0..1).
const rr = (x, y, x0, y0, x1, y1, r) => {
  const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r;
  const qy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

function color(x, y, maskable) {
  const outer = maskable ? -1 : rr(x, y, 0, 0, 1, 1, 0.22);
  if (outer > 0) return [0, 0, 0, 0];
  let c = BG;
  // Asa de la bolsa
  const handle = Math.abs(rr(x, y, 0.4, 0.25, 0.6, 0.5, 0.07)) - 0.018;
  if (handle < 0 && y < 0.36) c = MINT;
  // Cuerpo
  const flare = 0.05 * (y - 0.34);
  if (rr(x, y, 0.22 - flare * 0.8, 0.33, 0.78 + flare * 0.8, 0.79, 0.03) < 0) c = MINT;
  // Solapa de papel
  if (y > 0.375 && y < 0.388 && x > 0.22 && x < 0.78) c = BG;
  // Bocadillo
  const tail = y > 0.62 && y < 0.73 && x > 0.4 && x < 0.4 + (0.73 - y) * 1.1;
  if (rr(x, y, 0.32, 0.46, 0.68, 0.65, 0.06) < 0 || tail) c = BG;
  // Tres puntos
  for (const px of [0.41, 0.5, 0.59]) if (Math.hypot(x - px, y - 0.555) < 0.026) c = WHITE;
  return [...c, 255];
}

function png(size, maskable) {
  const S = 4;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let i = 0; i < S * S; i++) {
        const c = color((x + ((i % S) + 0.5) / S) / size, (y + (Math.floor(i / S) + 0.5) / S) / size, maskable);
        const a = c[3] / 255;
        sum[0] += c[0] * a; sum[1] += c[1] * a; sum[2] += c[2] * a; sum[3] += a;
      }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const a = sum[3] || 1;
      raw[o] = sum[0] / a; raw[o + 1] = sum[1] / a; raw[o + 2] = sum[2] / a;
      raw[o + 3] = (sum[3] / (S * S)) * 255;
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const dir = new URL('../public/icons/', import.meta.url);
writeFileSync(new URL('icon-192.png', dir), png(192, false));
writeFileSync(new URL('icon-512.png', dir), png(512, false));
writeFileSync(new URL('maskable-512.png', dir), png(512, true));
