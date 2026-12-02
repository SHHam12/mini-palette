import { readFileSync } from 'node:fs';

export const BRANDS = ['Citadel', 'Vallejo', 'Army Painter'];

// CIEDE2000 thresholds: < 2 is barely visible to most eyes, > 10 is clearly a different color.
const CLOSENESS = [[2, 'near match'], [5, 'close'], [10, 'substitute']];

export function closenessLabel(deltaE) {
  return CLOSENESS.find(([max]) => deltaE < max)?.[1] ?? 'rough';
}

export function loadCatalog(url = new URL('../data/paints.json', import.meta.url)) {
  return JSON.parse(readFileSync(url, 'utf8')).paints;
}

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function hexToLab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(srgbToLinear);
  // sRGB -> XYZ (D65), normalized by the reference white.
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

function hueAngle(b, a) {
  if (a === 0 && b === 0) return 0;
  const h = deg(Math.atan2(b, a));
  return h >= 0 ? h : h + 360;
}

// Sharma, Wu, Dalal (2005) formulation.
export function deltaE2000(lab1, lab2) {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const Cbar = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cbar ** 7 / (Cbar ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const h1p = hueAngle(b1, a1p);
  const h2p = hueAngle(b2, a2p);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp /= 2;
    else hbarp = h1p + h2p < 360 ? (hbarp + 360) / 2 : (hbarp - 360) / 2;
  }

  const T = 1 - 0.17 * Math.cos(rad(hbarp - 30)) + 0.24 * Math.cos(rad(2 * hbarp))
    + 0.32 * Math.cos(rad(3 * hbarp + 6)) - 0.2 * Math.cos(rad(4 * hbarp - 63));
  const dTheta = 30 * Math.exp(-(((hbarp - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cbarp ** 7 / (Cbarp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lbarp - 50) ** 2) / Math.sqrt(20 + (Lbarp - 50) ** 2);
  const Sc = 1 + 0.045 * Cbarp;
  const Sh = 1 + 0.015 * Cbarp * T;
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc;

  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2
    + Rt * (dCp / Sc) * (dHp / Sh));
}

export function closestPaints(hex, catalog) {
  const target = hexToLab(hex);
  return BRANDS.map((brand) => {
    let best = null;
    for (const paint of catalog) {
      if (paint.brand !== brand) continue;
      const d = deltaE2000(target, paint.lab ?? hexToLab(paint.hex));
      if (!best || d < best.deltaE) best = { ...paint, deltaE: d };
    }
    return best;
  })
    .filter(Boolean)
    .map(({ lab, deltaE, ...paint }) => ({
      ...paint,
      deltaE: Math.round(deltaE * 10) / 10,
      closeness: closenessLabel(deltaE),
    }));
}

const ROLES = ['base', 'shade', 'highlight'];

export function attachPaints(scheme, catalog) {
  return {
    ...scheme,
    parts: scheme.parts.map((part) => ({
      ...part,
      ...Object.fromEntries(ROLES.map((role) => [
        role,
        { ...part[role], paints: closestPaints(part[role].hex, catalog) },
      ])),
    })),
  };
}

export function withLab(catalog) {
  return catalog.map((paint) => ({ ...paint, lab: hexToLab(paint.hex) }));
}
