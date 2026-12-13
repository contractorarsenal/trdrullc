// Converts the brand font's outlines into JSON for the 3D lettering. Run by build.mjs.
import opentype from 'opentype.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const buf = readFileSync(here + '../fonts/anton.ttf');
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const glyphs = {};
for (const ch of 'U3.0') {
  const g = font.charToGlyph(ch);
  // getPath flips y for canvas; flip it back for 3D
  const cmds = g.getPath(0, 0, font.unitsPerEm).commands.map((c) => {
    if (c.type === 'M' || c.type === 'L') return [c.type, c.x, -c.y];
    if (c.type === 'Q') return ['Q', c.x1, -c.y1, c.x, -c.y];
    if (c.type === 'C') return ['C', c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y];
    return ['Z'];
  });
  glyphs[ch] = { a: g.advanceWidth, c: cmds };
}
const zero = font.charToGlyph('0').getBoundingBox();
writeFileSync(here + '../scene/glyphs.json', JSON.stringify({ cap: zero.y2 - zero.y1, glyphs }));
