// Builds data/paints.json from Arcturus5404/miniature-paints (MIT) markdown tables.
// Usage: node scripts/build-paints.mjs <dir-with-Citadel_Colour.md-Vallejo.md-Army_Painter.md>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Opaque brush paints only: washes, contrast, primers and airbrush lines don't match a flat hex.
const SOURCES = [
  { file: 'Citadel_Colour.md', brand: 'Citadel', lines: ['Base', 'Layer'] },
  { file: 'Vallejo.md', brand: 'Vallejo', lines: ['Game Color', 'Model Color', 'Mecha Color', 'Panzer Aces'] },
  { file: 'Army_Painter.md', brand: 'Army Painter', lines: ['Warpaints', 'Warpaints Fanatic'] },
];

const HEX = /`(#[0-9A-Fa-f]{6})`/;
// The source has no metallic flag; a metallic's flat hex would match ordinary colors.
// Flat paints whose names only sound metallic.
const NOT_METALLIC = /steel legion drab|bronze (brown|green)|gold(en)? (brown|yellow|olive)|heavy gold brown|silver grey|steel grey/i;
const METALLIC = /metal|bronze|copper|gold|silver|steel|alloy|brass|iron|chrome|pewter|leadbelcher|tin bitz|retributor|runelord|stormhost|sycorax|balthasar|gehenna|auric|liberator|hashut|warplock|fulgrim|runefang|castellax|ironbreaker|plate|weapon bronze/i;

function parseTable(markdown) {
  const rows = markdown.split('\n').filter((l) => l.startsWith('|'));
  const header = rows[0].split('|').slice(1, -1).map((h) => h.trim());
  return rows.slice(2).map((row) => {
    const cells = row.split('|').slice(1, -1).map((c) => c.trim());
    return Object.fromEntries(header.map((h, i) => [h, cells[i] ?? '']));
  });
}

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/build-paints.mjs <source-dir>');
  process.exit(1);
}

const paints = SOURCES.flatMap(({ file, brand, lines }) =>
  parseTable(readFileSync(join(dir, file), 'utf8'))
    .filter((r) => lines.includes(r.Set) && HEX.test(r.Hex) && (NOT_METALLIC.test(r.Name) || !METALLIC.test(r.Name)))
    .map((r) => ({
      brand,
      name: r.Name,
      line: r.Set,
      ...(r.Code ? { code: r.Code } : {}),
      hex: r.Hex.match(HEX)[1].toUpperCase(),
    })),
);

const out = {
  source: 'https://github.com/Arcturus5404/miniature-paints (MIT License, Copyright (c) 2022 Rick Fleuren)',
  note: 'Hex values are on-screen approximations of real paint colors.',
  paints,
};

mkdirSync('data', { recursive: true });
writeFileSync('data/paints.json', JSON.stringify(out, null, 1) + '\n');
const counts = paints.reduce((acc, p) => ({ ...acc, [p.brand]: (acc[p.brand] ?? 0) + 1 }), {});
process.stdout.write(`Wrote ${paints.length} paints: ${JSON.stringify(counts)}\n`);
