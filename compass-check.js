(function(root) {
  'use strict';

  // These fixed counters are the whole report. Native code validates the same
  // shape before it can reach the clipboard. Nothing is written to storage.
  const groups = [
    ['Frames', 'heading ignored invalid jump expired tilt missing rotation-advice magnetic-advice'],
    ['Cadence', 'head-0-55ms head-56-120ms head-121-180ms head-over-180ms raw-new raw-0-90ms raw-91-220ms raw-over-220ms'],
    ['Posture', 'flat tilted-20-26 tilted-over-26 landscape level-missing moving'],
    ['Rotation', 'q2-3 q1 q0 q-1 q-unknown accuracy-0-10 accuracy-wide accuracy-missing eligible confirmed'],
    ['Magnetometer', 'q2-3 q1 q0 q-1 q-unknown independent pair-missing field-outside agree disagree witnesses-max confirmed'],
    ['Dial', 'correction-ready correction-pending correction-unavailable live pointer-within-2 raw-within-2 center-within-2 both-within-2 pointer-only-within-2 steady green'],
    ['Changes', 'green-entered lost-reading lost-confidence lost-stillness lost-range lost-other'],
    ['Feedback', 'enabled turn-requests near-requests exact-requests'],
    ['Field fit', 'no-model incomplete inside strength-only dip-only both outside-bounded outside-strong outside-absolute'],
    ['More checks', 'rotation-estimate-missing rotation-estimate-sentinel rotation-estimate-zero rotation-estimate-invalid rotation-estimate-value all-within-2 confirmed-within-2 ready-within-2'],
    ['Corroboration', 'pair-tight pair-moderate pair-conflict gyro-quiet flat-12 bounded-pair bounded-ready bounded-witnesses-max bounded-window-250ms-steps-max'],
    ['Optional heading', 'platform-unavailable platform-waiting platform-tight platform-wide platform-confirmed fused-unavailable fused-waiting fused-invalid fused-tight fused-wide fused-conservative-tight fused-estimated fused-confirmed'],
    ['Green and cue', 'retained-tight lost-field lost-pair lost-history lost-motion lost-pending lost-advice exact-range exact-not-ready exact-latched exact-eligible']
  ].map(([title, fields]) => [title, fields.split(' ')]);

  function create() {
    const bins = groups.map(([,fields])=>Object.fromEntries(fields.map(x=>[x,0])));
    let headingAt = null, rawAt = null, wasGreen = false;
    function put(group, field, when) {
      if ((arguments.length === 2 || when === true) && Object.hasOwn(bins[group], field)) bins[group][field] = Math.min(1000,bins[group][field] + 1);
    }
    function quality(q) {
      return q === 3 || q === 2 ? 'q2-3' : q === 1 ? 'q1' : q === 0 ? 'q0' : q === -1 ? 'q-1' : 'q-unknown';
    }
    function packet(sample) {
      if (sample.status === 'missing' || sample.status === 'invalid') put(0,sample.status);
      else if (sample.status === 'quality') put(0, sample.input === 'magnetic' ? 'magnetic-advice' : 'rotation-advice');
      if (sample.status !== 'heading') return;
      put(0,'heading');
      if (Number.isFinite(sample.time) && (headingAt === null || sample.time > headingAt)) {
        if (headingAt !== null) {
          const gap = sample.time-headingAt;
          put(1,gap <= 55 ? 'head-0-55ms' : gap <= 120 ? 'head-56-120ms' : gap <= 180 ? 'head-121-180ms' : 'head-over-180ms');
        }
        headingAt = sample.time;
      }
      if (Number.isFinite(sample.fieldTime) && (rawAt === null || sample.fieldTime > rawAt)) {
        put(1,'raw-new');
        if (rawAt !== null) {
          const gap = sample.fieldTime-rawAt;
          put(1,gap <= 90 ? 'raw-0-90ms' : gap <= 220 ? 'raw-91-220ms' : 'raw-over-220ms');
        }
        rawAt = sample.fieldTime;
      }
      put(2, sample.portrait === false ? 'landscape' : !Number.isFinite(sample.level) ? 'level-missing' :
        sample.level >= Math.cos(20*Math.PI/180) ? 'flat' :
        sample.level >= Math.cos(26*Math.PI/180) ? 'tilted-20-26' : 'tilted-over-26');
      put(3,quality(sample.quality));
      put(3,!Number.isFinite(sample.accuracy) || sample.accuracy <= 0 ? 'accuracy-missing' :
        sample.accuracy <= 10.02 ? 'accuracy-0-10' : 'accuracy-wide');
      const platform = sample.platformStatus;
      put(11, platform !== 'value' ? platform === 'waiting' ? 'platform-waiting' : 'platform-unavailable' :
        Number.isFinite(sample.platformAccuracy) && sample.platformAccuracy <= 2 ? 'platform-tight' : 'platform-wide');
      const fused = sample.fusedStatus;
      put(11, fused !== 'value' ? fused === 'waiting' ? 'fused-waiting' : fused === 'invalid' ? 'fused-invalid' :
        'fused-unavailable' : Number.isFinite(sample.fusedAccuracy) && sample.fusedAccuracy <= 2 ? 'fused-tight' : 'fused-wide');
      put(11,'fused-conservative-tight',fused === 'value' && Number.isFinite(sample.fusedConservative) &&
        sample.fusedConservative > 0 && sample.fusedConservative <= 2);
      put(4,quality(sample.magneticQuality));
      put(4,'independent',sample.separateReference === true);
      const kind = sample.accuracySource;
      put(9, 'rotation-estimate-' + (['missing','sentinel','zero','invalid','value'].includes(kind)
        ? kind : Number.isFinite(sample.accuracy) && sample.accuracy > 0 ? 'value' : 'missing'));
    }

    function maximum(group, key, n, cap = 1000) {
      if (Number.isFinite(n) && n >= 0) bins[group][key] = Math.min(cap,Math.max(bins[group][key],Math.floor(n)));
    }
    function gates(flags) {
      put(2,'moving',flags.moving);
      put(3,'eligible',flags.fine);
      put(3,'confirmed',flags.checkedBy === 'reported');
      put(4,'pair-missing',flags.pairMissing);
      const fit = flags.fieldFit;
      put(4,'field-outside',fit === 'strength' || fit === 'dip' || fit === 'both');
      put(8,fit === 'strength' || fit === 'dip' ? fit + '-only' : fit);
      if (['bounded','strong','absolute'].includes(flags.fieldSeverity)) put(8,'outside-' + flags.fieldSeverity);
      if (['tight','moderate','conflict'].includes(flags.pairAgreement)) put(10,'pair-' + flags.pairAgreement);
      put(10,'gyro-quiet',flags.quietGyro);
      put(10,'flat-12',flags.flat12);
      put(10,'bounded-pair',flags.boundedPair);
      put(10,'bounded-ready',flags.boundedReady);
      maximum(10,'bounded-witnesses-max',flags.boundedWitnesses);
      maximum(10,'bounded-window-250ms-steps-max',flags.boundedWindowSteps,32);
      put(4,'agree',flags.agree);
      put(4,'disagree',flags.disagree);
      put(4,'confirmed',flags.checkedBy === 'magnetic');
      put(11,'platform-confirmed',flags.checkedBy === 'platform');
      put(11,'fused-estimated',flags.fusedEstimate === true);
      put(11,'fused-confirmed',flags.checkedBy === 'fused');
      put(12,'retained-tight',flags.retainedTight === true);
      maximum(4,'witnesses-max',flags.witnesses);
    }

    function picture(data) {
      put(5,'correction-' + data.correction);
      put(5,'live',data.live);
      put(5,'pointer-within-2',data.pointerWithin);
      put(5,'raw-within-2',data.rawWithin);
      put(5,'center-within-2',data.centerWithin);
      put(5,'both-within-2',data.pointerWithin && data.centerWithin);
      put(5,'pointer-only-within-2',data.pointerWithin && !data.centerWithin);
      const allWithin = data.pointerWithin === true && data.rawWithin === true && data.centerWithin === true;
      put(9,'all-within-2',allWithin);
      put(9,'confirmed-within-2',allWithin && data.confirmed === true);
      put(9,'ready-within-2',allWithin && data.ready === true);
      put(5,'steady',data.steady);
      put(5,'green',data.green);
      put(12,'exact-range',data.exactRange === true);
      if (data.green && data.exactRange) put(12,!data.ready || !data.steady ? 'exact-not-ready' :
        data.wasLatched ? 'exact-latched' : 'exact-eligible');
      if (data.green) {
        if (!wasGreen) put(6,'green-entered');
        wasGreen = true;
      } else {
        interruption(!data.live ? 'reading' : !data.confirmed ? 'confidence' :
          data.exactRange === false || !data.pointerWithin || !data.centerWithin ? 'range' :
          !data.steady || data.moving ? 'stillness' : 'other',data.confidenceWhy);
      }
    }

    function interruption(kind, confidenceWhy) {
      if (!wasGreen) return;
      put(6,'lost-' + kind);
      if (kind === 'confidence') put(12,'lost-' + (confidenceWhy || 'pending'));
      wasGreen = false;
    }

    return {
      packet, gates, picture, interruption,
      reason(kind) {
        if (kind === 'stale') put(0,'expired');
        else if (kind === 'ignored' || kind === 'jump' || kind === 'tilt' || kind === 'invalid') put(0,kind);
      },
      feedback(kind) { put(7,kind); },
      counts:()=>groups.map(([,fields],i)=>fields.map(field=>bins[i][field]))
    };
  }

  function summary(version, counts) {
    return ['Salah Qibla check v4 | Android ' + version + ' | 8 seconds',
      ...groups.map(([title,fields],i)=>title+': '+fields.map((x,j)=>x+'='+counts[i][j]).join(' '))].join('\n');
  }

  const api = { create, summary };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SalahCompassCheck = api;
})(globalThis);
