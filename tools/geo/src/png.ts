/**
 * PNG minimo, senza dipendenze: legge immagini non interlacciate in grigi o RGB a 8 o 16 bit
 * (quelle dell'analista e le nostre) e scrive immagini a 8 bit con uno o tre canali.
 */
import { deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface DecodedImage {
  width: number;
  height: number;
  depth: 8 | 16;
  channels: 1 | 3;
  /** I campioni, `channels` per pixel, riga per riga dall'alto. */
  samples: Uint16Array;
}

export interface PngHeader {
  width: number;
  height: number;
  depth: number;
  colorType: number;
}

export function readHeader(buf: Uint8Array): PngHeader {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  if (!b.subarray(0, 8).equals(SIGNATURE)) throw new Error('Non è un PNG');
  if (b.toString('latin1', 12, 16) !== 'IHDR') throw new Error('PNG senza IHDR');
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), depth: b[24]!, colorType: b[25]! };
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

export function decodePng(buf: Uint8Array): DecodedImage {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  const { width, height, depth, colorType } = readHeader(b);
  if (colorType !== 0 && colorType !== 2) throw new Error(`Tipo di colore PNG non gestito: ${colorType}`);
  const channels = colorType === 0 ? 1 : 3;
  if (depth !== 8 && depth !== 16) throw new Error(`Profondità non gestita: ${depth}`);
  if (b[28] !== 0) throw new Error('PNG interlacciato non gestito');
  const idat: Buffer[] = [];
  for (let pos = 8; pos < b.length; ) {
    const len = b.readUInt32BE(pos);
    const type = b.toString('latin1', pos + 4, pos + 8);
    if (type === 'IDAT') idat.push(b.subarray(pos + 8, pos + 8 + len));
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = (depth / 8) * channels;
  const stride = width * bpp;
  const prev = new Uint8Array(stride);
  const cur = new Uint8Array(stride);
  const samples = new Uint16Array(width * height * channels);
  const perRow = width * channels;
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1);
    const filter = raw[start]!;
    for (let i = 0; i < stride; i++) {
      const x = raw[start + 1 + i]!;
      const a = i >= bpp ? cur[i - bpp]! : 0;
      const up = prev[i]!;
      const c = i >= bpp ? prev[i - bpp]! : 0;
      const pred = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? up : filter === 3 ? (a + up) >> 1 : paeth(a, up, c);
      if (filter > 4) throw new Error(`Filtro PNG sconosciuto: ${filter}`);
      cur[i] = (x + pred) & 255;
    }
    for (let i = 0; i < perRow; i++) {
      samples[y * perRow + i] = depth === 16 ? (cur[2 * i]! << 8) | cur[2 * i + 1]! : cur[i]!;
    }
    prev.set(cur);
  }
  return { width, height, depth, channels, samples };
}

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Scrive un PNG a 8 bit: `channels` 1 (grigi) o 3 (RGB). Per ogni riga sceglie il filtro più compatto. */
export function encodePng(width: number, height: number, channels: 1 | 3, data: Uint8Array): Buffer {
  const stride = width * channels;
  if (data.length !== stride * height) throw new Error('Dimensioni dei dati sbagliate');
  const out = Buffer.alloc((stride + 1) * height);
  const candidate = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const row = data.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? data.subarray((y - 1) * stride, y * stride) : new Uint8Array(stride);
    let best = -1;
    let bestScore = Infinity;
    for (let f = 0; f <= 4; f++) {
      let score = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= channels ? row[i - channels]! : 0;
        const up = prev[i]!;
        const c = i >= channels ? prev[i - channels]! : 0;
        const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : paeth(a, up, c);
        const v = (row[i]! - pred) & 255;
        candidate[i] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) {
        bestScore = score;
        best = f;
        out[y * (stride + 1)] = f;
        out.set(candidate, y * (stride + 1) + 1);
      }
    }
    if (best < 0) throw new Error('Nessun filtro scelto');
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 1 ? 0 : 2;
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(out, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}
