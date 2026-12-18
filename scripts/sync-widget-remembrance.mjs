import fs from 'node:fs';
import assert from 'node:assert/strict';

const script = new URL('../Salah-iPhone-Widgets-1.6.8.js', import.meta.url);
const catalog = JSON.parse(fs.readFileSync(new URL('../remembrance.json', import.meta.url), 'utf8'));
const fields = ['id', 'period', 'title', 'arTitle', 'repeat', 'ar', 'transliteration', 'en', 'reference', 'arReference'];
const periods = ['morning', 'evening'];
// Post-Fajr is a specific occasion, not a card to show later in arbitrary morning slots.
const specificOccasion = 'beneficial-knowledge-after-fajr';
const display = catalog.filter(({ period, id }) => ['both', ...periods].includes(period) && id !== specificOccasion);
assert.equal(new Set(catalog.map(({ id }) => id)).size, catalog.length);
assert(display.some(({ id, period }) => id === 'glory-and-praise' && period === 'both'));
for (const entry of display) {
  assert.match(entry.id, /^[a-z0-9-]{1,40}$/);
  for (const field of ['title', 'arTitle', 'reference', 'arReference']) assert(entry[field]?.trim(), entry.id + ':' + field);
  for (const field of ['ar', 'transliteration', 'en']) {
    const wording = entry[field];
    if (typeof wording === 'string') assert(wording.trim(), entry.id + ':' + field);
    else for (const period of periods.filter(period => entry.period === 'both' || entry.period === period))
      assert(wording?.[period]?.trim(), entry.id + ':' + period + ':' + field);
  }
  if (entry.repeat !== undefined) assert(Number.isSafeInteger(entry.repeat) && entry.repeat > 0, entry.id);
}
const entries = display.map(entry => Object.fromEntries(fields.flatMap(field =>
  entry[field] === undefined ? [] : [[field, entry[field]]])));
const start = '// BEGIN GENERATED REMEMBRANCE';
const end = '// END GENERATED REMEMBRANCE';
const marker = /\/\/ BEGIN GENERATED REMEMBRANCE\n[^]*?\n\/\/ END GENERATED REMEMBRANCE/g;
const old = fs.readFileSync(script, 'utf8');
assert.equal([...old.matchAll(marker)].length, 1, 'Expected one marked widget catalog');
const serial = '[' + entries.map(entry => '\n  ' + JSON.stringify(entry)).join(',') + '\n]';
const next = old.replace(marker, () => start + '\nconst readings = ' + serial + ';\n' + end);
if (process.argv.includes('--check')) assert.equal(next, old, 'Run node scripts/sync-widget-remembrance.mjs');
else fs.writeFileSync(script, next);
console.log(`${entries.length} timed remembrance entries embedded from the canonical catalog.`);
