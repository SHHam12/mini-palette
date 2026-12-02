import { describe, it, expect } from 'vitest';
import { deltaE2000, hexToLab, closestPaints, attachPaints, closenessLabel } from '../src/paints.js';

const catalog = [
  { brand: 'Citadel', name: 'Mephiston Red', line: 'Base', hex: '#960C09' },
  { brand: 'Citadel', name: 'Abaddon Black', line: 'Base', hex: '#000000' },
  { brand: 'Vallejo', name: 'Bloody Red', line: 'Game Color', hex: '#A30F12' },
  { brand: 'Vallejo', name: 'Black', line: 'Game Color', hex: '#0A0A0A' },
  { brand: 'Army Painter', name: 'Pure Red', line: 'Warpaints', hex: '#B5160F' },
];

describe('deltaE2000', () => {
  it('matches the Sharma et al. reference pair', () => {
    const d = deltaE2000({ L: 50, a: 2.6772, b: -79.7751 }, { L: 50, a: 0, b: -82.7485 });
    expect(d).toBeCloseTo(2.0425, 3);
  });

  it('is zero for identical colors', () => {
    expect(deltaE2000(hexToLab('#8B2E2E'), hexToLab('#8B2E2E'))).toBe(0);
  });
});

describe('hexToLab', () => {
  it('maps white to L=100', () => {
    expect(hexToLab('#FFFFFF').L).toBeCloseTo(100, 1);
  });
});

describe('closestPaints', () => {
  it('returns the single closest paint per brand, sorted by brand order', () => {
    const result = closestPaints('#9A1010', catalog);
    expect(result.map((p) => p.brand)).toEqual(['Citadel', 'Vallejo', 'Army Painter']);
    expect(result[0].name).toBe('Mephiston Red');
    expect(result[1].name).toBe('Bloody Red');
    expect(result[0].deltaE).toBeGreaterThanOrEqual(0);
  });
});

describe('closenessLabel', () => {
  it('buckets deltaE into beginner-friendly labels', () => {
    expect(closenessLabel(1.5)).toBe('near match');
    expect(closenessLabel(4)).toBe('close');
    expect(closenessLabel(8)).toBe('substitute');
    expect(closenessLabel(15)).toBe('rough');
  });
});

describe('attachPaints', () => {
  it('adds paint matches to every swatch without mutating the input', () => {
    const scheme = {
      summary: '', harmony: '', tips: [],
      parts: [{
        name: 'Cloak', why: '',
        base: { hex: '#9A1010', label: 'Red' },
        shade: { hex: '#050505', label: 'Black' },
        highlight: { hex: '#B5160F', label: 'Bright red' },
      }],
    };
    const result = attachPaints(scheme, catalog);
    expect(result.parts[0].base.paints).toHaveLength(3);
    expect(result.parts[0].shade.paints[0].name).toBe('Abaddon Black');
    expect(result.parts[0].highlight.paints[2]).toMatchObject({ name: 'Pure Red', closeness: 'near match' });
    expect(scheme.parts[0].base.paints).toBeUndefined();
  });
});
