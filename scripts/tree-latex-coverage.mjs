// Regenerate with a complete TeX Live installation and fontconfig. Store
// coverage bits only, never font files, outlines or sample text.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const lookup = name => execFileSync('kpsewhich', [name], { encoding: 'utf8' }).trim();
const glyphs = new Set();
for (const font of ['FandolSong-Regular.otf', 'HaranoAjiMincho-Regular.otf']) {
  const ranges = execFileSync('fc-query', ['--format=%{charset}', lookup(font)], { encoding: 'utf8' });
  for (const range of ranges.trim().split(/\s+/)) {
    const [start, end = start] = range.split('-').map(hex => parseInt(hex, 16));
    for (let code = start; code <= end; code++) glyphs.add(code);
  }
}

// CJKutf8 uses 256-slot TeX metric files. An absent character has width
// index zero in the TFM character info table.
const legacy = new Set();
for (const prefix of ['gbsnu', 'bsmiu', 'udmj']) {
  const dir = dirname(lookup(prefix + '4e.tfm'));
  for (const file of readdirSync(dir)) {
    if (!file.startsWith(prefix) || !/^[a-f0-9]{2}\.tfm$/.test(file.slice(prefix.length))) continue;
    const plane = parseInt(file.slice(prefix.length, -4), 16);
    const data = readFileSync(join(dir, file));
    const offset = 24 + 4 * data.readUInt16BE(2);
    const first = data.readUInt16BE(4), last = data.readUInt16BE(6);
    for (let slot = first; slot <= last; slot++) {
      if (data[offset + (slot - first) * 4]) legacy.add(plane * 256 + slot);
    }
  }
}

const packed = Buffer.alloc((0xa000 - 0x4e00) / 4);
for (let code = 0x4e00; code < 0xa000; code++) {
  const flags = Number(glyphs.has(code)) + 2 * Number(legacy.has(code));
  packed[(code - 0x4e00) >> 2] |= flags << (2 * (code % 4));
}
writeFileSync(new URL('../src/shared/tree-latex-han.json', import.meta.url), JSON.stringify(packed.toString('base64')) + '\n');
