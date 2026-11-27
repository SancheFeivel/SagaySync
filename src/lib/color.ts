// Color math for group accents. No React Native imports, so it can be tested with plain Node.
import { unzlibSync } from 'fflate';

type RGB = [number, number, number];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToHex = ([r, g, b]: RGB) =>
  `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;

/** h, s, l all 0..1 */
export function rgbToHsl([r, g, b]: RGB): RGB {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

export function hslToRgb([h, s, l]: RGB): RGB {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

/** The color as rgba() with the given opacity (0..1). */
export function withAlpha(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Blend `b` into `a` by `t` (0 = all a, 1 = all b). */
export function mix(a: string, b: string, t: number) {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

function luminance(hex: string) {
  const c = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** WCAG contrast ratio between two colors. */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/* ---------- Picking a color out of a picture ---------- */

const BUCKETS = 18; // 20° of hue each

/**
 * The picture's main color: the hue that covers the most of it, counting only clearly colored
 * pixels (no white, black or gray, no see-through parts). Returns null for a gray or black-and-white
 * picture, so the group gets a palette color instead.
 */
export function pickAccent(rgba: Uint8Array, width: number, height: number): string | null {
  const w = new Float64Array(BUCKETS);
  const sum = Array.from({ length: BUCKETS }, () => [0, 0, 0]);
  let opaque = 0, colored = 0;
  for (let i = 0; i < width * height * 4; i += 4) {
    if (rgba[i + 3] < 160) continue;
    opaque++;
    const px: RGB = [rgba[i], rgba[i + 1], rgba[i + 2]];
    const [h, s, l] = rgbToHsl(px);
    if (s < 0.25 || l < 0.12 || l > 0.9) continue;
    colored++;
    // Rich mid-tones count more than pale or very dark ones.
    const weight = s * (1 - Math.abs(l - 0.5));
    const b = Math.floor(h * BUCKETS) % BUCKETS;
    w[b] += weight;
    sum[b][0] += px[0] * weight; sum[b][1] += px[1] * weight; sum[b][2] += px[2] * weight;
  }
  if (!opaque || colored / opaque < 0.06) return null;

  // A hue sitting on a bucket edge is split in two, so score each bucket with half its neighbors.
  const at = (i: number) => (i + BUCKETS) % BUCKETS;
  let best = 0, bestScore = -1;
  for (let i = 0; i < BUCKETS; i++) {
    const score = w[i] + 0.5 * (w[at(i - 1)] + w[at(i + 1)]);
    if (score > bestScore) { bestScore = score; best = i; }
  }
  let tw = 0;
  const out: RGB = [0, 0, 0];
  for (const i of [at(best - 1), best, at(best + 1)]) {
    tw += w[i];
    out[0] += sum[i][0]; out[1] += sum[i][1]; out[2] += sum[i][2];
  }
  return tw ? rgbToHex([out[0] / tw, out[1] / tw, out[2] / tw]) : null;
}

/* ---------- The tones a card uses ---------- */

export type Tone = {
  /** Strong version: side bars, letters, small text. Always readable on white. */
  ink: string;
  /** Faint flat fill for a card's surface (used where a gradient can't be drawn). */
  tint: string;
  /** Where a card's corner wash starts; it fades to white. */
  wash: string;
  /** Light fill for badges (letter badges, date boxes). */
  soft: string;
  /** Hairline border. */
  line: string;
};

/**
 * Turns any color into the four tones the cards use. The color is pulled into a calm, readable
 * range first, so a neon or pastel logo still gives a tone that sits well next to navy and yellow.
 */
export function toneFrom(hex: string): Tone {
  const [h, s0, l0] = rgbToHsl(hexToRgb(hex));
  const s = clamp(s0, 0.35, 0.75);
  let l = clamp(l0, 0.22, 0.42);
  let ink = rgbToHex(hslToRgb([h, s, l]));
  // Yellows and greens stay light at the same lightness; darken until text in this color is readable.
  while (contrast(ink, '#ffffff') < 4.5 && l > 0.15) {
    l -= 0.02;
    ink = rgbToHex(hslToRgb([h, s, l]));
  }
  return {
    ink,
    tint: mix('#ffffff', ink, 0.045),
    wash: mix('#ffffff', ink, 0.12),
    soft: mix('#ffffff', ink, 0.12),
    line: mix('#ffffff', ink, 0.2),
  };
}

/**
 * Colors for groups without a picture (or with a gray one). Picked to sit next to the navy and
 * yellow brand without clashing, and to stay away from the red used for Deadline and Cancelled.
 * No teal: The Shell's logo already gives it teal.
 */
export const PALETTE = ['#2F5BD3', '#7A4BC9', '#C25A1C', '#B8326E', '#3C7D2B'] as const;

/* ---------- Reading a small PNG ---------- */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12)
      | ((B64.indexOf(clean[i + 2]) & 63) << 6) | (B64.indexOf(clean[i + 3]) & 63);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

/**
 * Decodes an 8-bit, non-interlaced PNG (what the image manipulator writes) into RGBA pixels.
 * Throws on anything else; the caller falls back to a palette color.
 */
export function decodePng(buf: Uint8Array): { width: number; height: number; data: Uint8Array } {
  const u32 = (i: number) => ((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3]) >>> 0;
  if (u32(0) !== 0x89504e47) throw new Error('Not a PNG');
  let pos = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  let palette: Uint8Array | null = null, trns: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (pos < buf.length) {
    const len = u32(pos);
    const name = String.fromCharCode(buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7]);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (name === 'IHDR') {
      width = u32(pos + 8); height = u32(pos + 12);
      depth = body[8]; type = body[9]; interlace = body[12];
    } else if (name === 'PLTE') palette = body;
    else if (name === 'tRNS') trns = body;
    else if (name === 'IDAT') idat.push(body);
    else if (name === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || interlace !== 0) throw new Error('Unsupported PNG');
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[type];
  if (!channels) throw new Error('Unsupported PNG');

  const joined = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of idat) { joined.set(c, o); o += c.length; }
  const raw = unzlibSync(joined);

  // Undo the per-row filters.
  const stride = width * channels;
  const px = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? px[row + x - channels] : 0;
      const b = y > 0 ? px[row - stride + x] : 0;
      const c = x >= channels && y > 0 ? px[row - stride + x - channels] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[row + x] = v & 255;
    }
  }

  const data = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < width * height; i++, j += channels) {
    let r, g, b, a = 255;
    if (type === 0) { r = g = b = px[j]; }
    else if (type === 4) { r = g = b = px[j]; a = px[j + 1]; }
    else if (type === 2) { r = px[j]; g = px[j + 1]; b = px[j + 2]; }
    else if (type === 6) { r = px[j]; g = px[j + 1]; b = px[j + 2]; a = px[j + 3]; }
    else {
      const k = px[j];
      r = palette?.[k * 3] ?? 0; g = palette?.[k * 3 + 1] ?? 0; b = palette?.[k * 3 + 2] ?? 0;
      a = trns && k < trns.length ? trns[k] : 255;
    }
    data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = b; data[i * 4 + 3] = a;
  }
  return { width, height, data };
}
