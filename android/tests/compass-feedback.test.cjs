'use strict';
// Run in the patched Android project, not the published web app:
// node path/to/compass-feedback.test.cjs [path/to/android-project]
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const root = path.resolve(process.argv[2] || '.');
const script = f => fs.readFileSync(path.join(root, 'web', f + '.js'), 'utf8');
const app = script('app');
const start = app.indexOf('  const compassPoints =');
const end = app.indexOf('  const fastingLabels =', start);
assert(start > 0 && end > start);
const notes = app.match(/  const (?:alignmentNotes|compassTickNotes) = [^;]+;/g);
assert.equal(notes.length, 2);
assert(app.includes("native.on('compass', readAndroidCompass)"));

function fixture() {
  // Exercise the real native bridge, heading filter, turn calculation and UI event handlers.
  const events = [], tones = [], audioEvents = [], nodes = new Map();
  let now = 1000;
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, {
      hidden:false, dataset:{}, classList:{toggle(){}}, setAttribute(){},
      addEventListener(type, callback) { this[type] = callback; }
    });
    return nodes.get(id);
  };
  const window = {
    SalahAndroid:{postMessage:value => events.push(JSON.parse(value))},
    removeEventListener(){}, screen:{orientation:{removeEventListener(){}}}
  };
  const env = vm.createContext({
    window, $:get, document:{hidden:false, addEventListener(){}}, performance:{now:()=>now},
    setTimeout(){}, clearTimeout(){}, cfg:{qiblaSound:true}, store(){},
    audio:{chime(){assert.fail('Native compass must not use prayer audio');}},
    SalahAudio:{create(level){
      assert.equal(level,100);
      return {chime:n => { tones.push(JSON.parse(JSON.stringify(n))); return true; },
        unlock:async()=>true, stop:()=>audioEvents.push('stop')};
    }},
    isArabic:false, translate:x=>x, displayLocation:()=>'', uiLocale:'en-GB',
    currentPlace:{lat:52,lng:-1,location:'Fixture'}, norm360:n=>(n%360+360)%360
  });
  for (const name of ['platform', 'compass']) vm.runInContext(script(name), env);
  const api = vm.runInContext([
    'const {SalahNative:native, SalahCompass} = window;', ...notes, app.slice(start,end),
    "native.on('compass', readAndroidCompass);",
    'qiblaCompassOn=true; compassRun=1; magneticVariation=0; expectedMagneticStrength=49; renderQibla();',
    '({bearing:qiblaTarget.bearing, renderQibla, stopCompass, change:v=>{magneticVariation=v;renderQibla()}})'
  ].join('\n'), env);
  const push = (offset, count=1, extra={}) => {
    for (let i=0;i<count;i++) {
      now+=60;
      window.SalahAndroid.onmessage({data:JSON.stringify({
        type:'compass', run:1, status:'heading', heading:api.bearing+offset, time:now,
        portrait:true, level:1, accuracy:3, rotation:0, fieldMicrotesla:49, ...extra
      })});
    }
  };
  const check = expected => {
    const cues = events.filter(e=>e.type==='alignmentHaptic');
    const chimes = tones.filter(t=>t[0][0]===740);
    assert.equal(cues.length,expected,'alignment pulse count');
    assert.equal(chimes.length,expected,'alignment chime count');
    for (const c of cues) {
      assert.deepEqual(Object.keys(c).sort(),['run','time','type']);
      assert(c.run===1 && c.time>1000 && c.time<=now);
    }
    for (const c of chimes) assert.deepEqual(c,[[740,0,.13,.08],[990,.14,.24,.10]]);
  };
  return {...api, push, check, events, tones, audioEvents, env, get};
}

test('green threshold is still two degrees and needs three steady samples', () => {
  const f=fixture();
  f.push(2,2); f.check(0);
  f.push(2); f.check(1);
  f.push(2,100); f.renderQibla(); f.check(1);
  const g=fixture(); g.push(2.05,40); g.check(0);
});

test('boundary noise, repeats, short turns and pauses are not fresh arrivals', () => {
  const f=fixture();
  f.push(1,5);
  for (let i=0;i<24;i++) { f.push(2.6,4); f.push(.9,4); }
  f.push(7,4); f.push(1,15); f.push(0,3,{level:.4}); f.push(0,15);
  f.push(0,4,{accuracy:-1}); f.push(0,15); f.check(1);
});

test('real turn and return gives a second paired cue; approach ticks are distinct', () => {
  const f=fixture();
  f.push(0,20); f.push(12,20); f.push(7,10); f.push(0,15);
  f.check(2);
  assert(f.events.some(e=>e.type==='compassTick'));
  assert(f.tones.some(n=>n[0][0]===970));
});

test('foreground, session, level, field and accuracy are required', () => {
  for (const extra of [{level:.4},{level:null},{portrait:false},{accuracy:-1},{accuracy:21},
      {fieldMicrotesla:95},{heading:null},{status:'missing'},{run:22},{status:'motion',rate:0}]) {
    const f=fixture(); f.push(0,12,extra); f.check(0);
  }
  const f=fixture(); f.env.document.hidden=true; f.push(0,20); f.check(0);
  const g=fixture(); g.get('qiblaPanel').hidden=true; g.push(0,20); g.check(0);
  const h=fixture(); h.change(null); h.push(0,20); h.check(0);
  const i=fixture(); i.push(80,10); i.push(0,20); i.check(0);
});

test('changing the feedback setting stops haptics and suppresses sound with no replay', () => {
  const f=fixture(); const toggle=f.get('qiblaChime');
  toggle.checked=false; toggle.change();
  assert.equal(f.events.at(-1).type,'cancelCompassPulse');
  assert.deepEqual(f.audioEvents,['stop']);
  f.push(12,15); f.push(6,10); f.push(0,15); f.check(0); assert.deepEqual(f.tones,[]);
  toggle.checked=true; toggle.change(); f.push(0,30); f.check(0);
  f.push(8,20); f.push(0,20); f.check(1);
});

test('unusable reading during the cue cancels it and stop rejects old samples', () => {
  const f=fixture(); f.push(0,3); f.check(1);
  f.push(0,1,{portrait:false}); assert.equal(f.events.at(-1).type,'cancelCompassPulse');
  f.stopCompass(); assert.equal(f.events.at(-1).type,'stopCompass');
  assert.deepEqual(f.audioEvents,['stop']);
  f.push(6,20); f.push(0,20); f.check(1);
});

test('gate rejects duplicate samples, cooldown and interrupted exits', () => {
  const f=fixture(); const gate=f.env.window.SalahCompass.createAlignmentCue(2);
  const hit=(ms,degrees)=>gate.check(ms,degrees,true);
  assert(hit(100,0)); assert(!hit(100,0));
  for (let t=200;t<=900;t+=100) assert(!hit(t,5));
  assert(!hit(1000,0)); assert(hit(1600,0));
  assert(!hit(1800,9)); assert(!hit(2500,9)); assert(!hit(3200,1));
  assert(!hit(3400,9)); assert(!hit(3600,null)); assert(!hit(3800,9)); assert(!hit(4000,1));
  gate.reset(); assert(hit(100,0));
});
