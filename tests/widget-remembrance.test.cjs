const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const file = path.join(__dirname, '..', 'Salah-iPhone-Widgets-1.6.8.js');
const src = fs.readFileSync(file, 'utf8');
const original = process.argv[2] && fs.readFileSync(process.argv[2], 'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'remembrance.json')));
const byId = new Map(catalog.map(entry => [entry.id, entry]));
const official = 'https://taim-7.github.io/Salah-app/';
const legacyWebsite = 'https://taim-7.github.io/salah-app/';
execFileSync(process.execPath, [path.join(__dirname, '../scripts/sync-widget-remembrance.mjs'), '--check']);

class Stack {
  entries = [];
  addText(value) {
    assert.equal(typeof value, 'string');
    assert(value.length);
    const part = { value, centre: false, right: false,
      centerAlignText() { this.centre = true; }, rightAlignText() { this.right = true; }, leftAlignText() {} };
    this.entries.push(part);
    return part;
  }
  addDate(date) { const part = this.addText(date.toISOString()); part.applyTimerStyle = () => {}; return part; }
  addStack() { const child = new Stack(); this.entries.push(child); return child; }
  addImage() { return { centerAlignImage() {} }; }
  texts() { return this.entries.flatMap(entry => entry instanceof Stack ? entry.texts() : [entry]); }
  addSpacer() {}
  setPadding() {}
  layoutVertically() {}
  layoutHorizontally() {}
  centerAlignContent() {}
  bottomAlignContent() {}
  topAlignContent() {}
}
class Primitive { constructor(...values) { this.values = values; } }
const profile = { lat:54.9966, lng:-7.3086, name:'Derry', activeSource:'angles', language:'en', website:official };
const cases = ['small','medium','large','extraLarge','accessoryRectangular','accessoryCircular','accessoryInline'];
const offline = [];
async function load({ stamp, family = 'small', parameter = 'remembrance', saved = null, script = src }) {
  let widget;
  const instant = new Date(stamp);
  const keychain = new Map(saved ? [['salah.widgets.profile', JSON.stringify(saved)]] : []);
  let resolve, reject;
  const finished = new Promise((yes, no) => { resolve = yes; reject = no; });
  class WallClock extends Date { constructor(...args) { super(...(args.length ? args : [instant])); } }
  const ctx = {
    Date:WallClock, ListWidget:Stack, LinearGradient:Primitive, Color:Primitive, Point:Primitive, Size:Primitive,
    URLScheme:{ forRunningScript:() => 'scriptable:///run/Salah' }, SFSymbol:{ named:name => ({ image:name }) },
    config:{ widgetFamily:family, runsInWidget:true }, args:{ widgetParameter:parameter },
    Font:{ systemFont:x => x, semiboldSystemFont:x => x, boldSystemFont:x => x, mediumSystemFont:x => x,
      monospacedDigitSystemFont:x => x },
    Keychain:{ contains:key => keychain.has(key), get:key => keychain.get(key), set:(key, value) => keychain.set(key, value) },
    Request: class { constructor(url) { offline.push(url); } async loadJSON() { throw new Error('offline'); } },
    Script:{ setWidget:card => { widget = card; }, complete:() => resolve(widget) },
    finishWithError:reject,
  };
  vm.runInNewContext(script.replace(/main\(\);\s*$/, 'main().catch(finishWithError);'), ctx);
  ctx.widget = await finished;
  ctx.plus = offset => new WallClock(+instant + offset);
  return ctx;
}
const read = card => {
  const match = /#remembrance-(morning|evening)(?:\/([a-z0-9-]+))?$/.exec(card.url);
  assert(match, card.url);
  return { period:match[1], entry:byId.get(match[2]), id:match[2] };
};
const value = (entry, field, period) => typeof entry[field] === 'string' ? entry[field] : entry[field][period];

(async () => {
  const seen = {morning:new Set, evening:new Set};
  for (let index = 0; index < catalog.length; index++) {
    for (const [period, hour] of [['morning',10], ['evening',18]]) {
      const stamp = new Date(Date.UTC(2026, 11, index + 1, hour));
      const cards = await Promise.all(cases.map(async (family, i) => {
        const lang = i % 2 ? 'ar' : 'en';
        const { widget:card } = await load({ stamp, family, saved:profile, parameter:'remembrance | ' + lang });
        const {period:actual, entry, id} = read(card);
        assert.equal(actual, period);
        assert(card.url.startsWith(official));
        assert(+card.refreshAfterDate > +stamp && +card.refreshAfterDate <= +stamp + 30*60000);
        const texts = card.texts().map(line => line.value);
        if (['accessoryCircular','accessoryInline'].includes(family)) {
          assert.equal(id, undefined);
          assert.equal(texts.length, 1);
          return null;
        }
        assert.equal(entry?.id, id);
        assert(['both', period].includes(entry.period), id);
        seen[period].add(id);
        const [title, hint] = lang === 'ar' ? [entry.arTitle, 'اضغط لقراءة الذكر كاملًا'] :
          [entry.title, 'Tap to read the full dhikr'];
        if (family === 'accessoryRectangular') {
          assert(texts.includes(title));
          assert(texts.length <= 3);
          assert(!texts.includes(value(entry, 'ar', period)));
        } else if (texts.includes(hint)) {
          assert(texts.includes(title));
        } else {
          assert(texts.includes(value(entry, 'ar', period)));
          if (lang === 'ar') assert(!texts.includes(value(entry, 'en', period)));
          else assert(texts.indexOf(value(entry, 'ar', period)) <
            texts.indexOf(value(entry, 'transliteration', period)) &&
            texts.indexOf(value(entry, 'transliteration', period)) < texts.indexOf(value(entry, 'en', period)));
        }
        return id;
      }));
      assert.equal(new Set(cards.filter(Boolean)).size, 1, 'all detailed widgets show the same entry');
    }
  }
  for (const period of ['morning','evening'])
    assert.deepEqual(seen[period], new Set(catalog.filter(row => ['both', period].includes(row.period) && row.id !== 'beneficial-knowledge-after-fajr').map(row => row.id)));
  assert.equal(offline.length, 0, 'no attempted fetch with local prayer settings');

  const at = async (stamp, extra={}) => (await load({ stamp, saved:profile, ...extra })).widget;
  const morning = await at('2026-12-12T10:00:00Z');
  assert.equal(morning.url, (await at('2026-12-12T10:29:00Z')).url);
  const late = await at('2026-12-12T23:59:00Z');
  assert.equal(late.url, (await at('2026-12-13T01:00:00Z')).url);
  assert.equal(read(await at('2026-12-12T06:30:00Z')).period, 'evening');
  assert.equal(read(await at('2026-12-12T17:00:00Z')).period, 'evening');
  assert.equal(read(await at('2026-12-12T10:00:00Z',{ saved:null })).period, 'morning');
  assert.equal((await at('2026-12-12T10:00:00Z',{ saved:null })).url,morning.url);
  assert.equal((await at('2026-12-12T10:00:00Z',{ saved:{...profile,website:legacyWebsite} })).url,morning.url);
  assert.equal((await at('2026-12-12T10:00:00Z',{ parameter:'remembrance | ' + legacyWebsite })).url,morning.url);
  assert.equal(read(await at('2026-12-12T10:00:00Z',{ parameter:'remembrance | https://example.org/custom/?lang=ar#old' })).id,read(morning).id);
  assert((await at('2026-12-12T10:00:00Z',{ parameter:'remembrance | https://example.org/custom/?lang=ar#old' })).url.startsWith('https://example.org/custom/?lang=ar#remembrance-morning/'));
  const onlineProfile = { ...profile, activeSource:'moonsighting' };
  const fallback = await at('2026-12-12T10:00:00Z',{saved:onlineProfile});
  assert.equal(fallback.url,morning.url);
  assert.equal(offline.length, 1, 'only configured timings provider requested one offline day, never the catalogue');

  if (original) for (const mode of ['next','countdown','timetable','dashboard']) for (const family of cases) {
    const settings = { stamp:'2026-12-12T10:00:00Z', family, parameter:mode, saved:profile };
    const a = (await load({ ...settings, script:original })).widget;
    const b = (await load(settings)).widget;
    assert.deepEqual(b.texts().map(line => line.value), a.texts().map(line => line.value), mode + family);
    assert.equal(b.url,a.url);
    assert.equal(+b.refreshAfterDate,+a.refreshAfterDate);
  }
  console.log('PASS: all '+seen.morning.size+' morning and '+seen.evening.size+' evening IDs; all widget families, EN/AR, fixed rotation, midnight handover, older options, offline catalogue, untouched prayer layouts.');
})().catch(error => { console.error(error); process.exitCode = 1; });
