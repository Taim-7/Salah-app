(function (root) {
  'use strict';

  const signedTurn = (from, to) => (to - from + 540) % 360 - 180;
  const normalise = angle => (angle % 360 + 360) % 360;
  const KAABA = { lat:21.422487, lng:39.826206 };
  const flattening = 1 / 298.257223563;
  const semiMinorAxis = 6378137 * (1 - flattening);
  const rad = Math.PI / 180;
  const headingWindow = 320;
  const jumpLimit = 30;

  function qiblaGeodesic(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    // Vincenty's inverse geodesic on WGS84. The UK and Ireland are far from the antipode of the Kaaba.
    const u1 = Math.atan((1 - flattening) * Math.tan(lat * rad));
    const u2 = Math.atan((1 - flattening) * Math.tan(KAABA.lat * rad));
    const sinU1 = Math.sin(u1), cosU1 = Math.cos(u1), sinU2 = Math.sin(u2), cosU2 = Math.cos(u2);
    const longitudeGap = signedTurn(lng, KAABA.lng) * rad;
    let lambda = longitudeGap;
    for (let iteration = 0; iteration < 32; iteration++) {
      const sinLambda = Math.sin(lambda), cosLambda = Math.cos(lambda);
      const east = cosU2 * sinLambda;
      const north = cosU1 * sinU2 - sinU1 * cosU2 * cosLambda;
      const sinSigma = Math.hypot(east, north);
      if (sinSigma < 1e-15) return null;
      const cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
      const sigma = Math.atan2(sinSigma, cosSigma);
      const sinAlpha = cosU1 * east / sinSigma;
      const cosSqAlpha = Math.max(0, 1 - sinAlpha ** 2);
      const cos2SigmaMid = cosSqAlpha > 1e-15 ? cosSigma - 2 * sinU1 * sinU2 / cosSqAlpha : 0;
      const correction = flattening * cosSqAlpha * (4 + flattening * (4 - 3 * cosSqAlpha)) / 16;
      const next = longitudeGap + (1 - correction) * flattening * sinAlpha *
        (sigma + correction * sinSigma * (cos2SigmaMid + correction * cosSigma * (2 * cos2SigmaMid ** 2 - 1)));
      if (Math.abs(next - lambda) < 1e-12) {
        const uSquared = cosSqAlpha * (1 / (1 - flattening) ** 2 - 1);
        const a = 1 + uSquared * (4096 + uSquared * (-768 + uSquared * (320 - 175 * uSquared))) / 16384;
        const b = uSquared * (256 + uSquared * (-128 + uSquared * (74 - 47 * uSquared))) / 1024;
        const deltaSigma = b * sinSigma * (cos2SigmaMid + b / 4 *
          (cosSigma * (2 * cos2SigmaMid ** 2 - 1) -
            b / 6 * cos2SigmaMid * (4 * sinSigma ** 2 - 3) * (4 * cos2SigmaMid ** 2 - 3)));
        return { bearing:normalise(Math.atan2(east, north) / rad), km:semiMinorAxis * a * (sigma - deltaSigma) / 1000 };
      }
      lambda = next;
    }
    return null;
  }

  function fieldLooksDistorted(observed, expected) {
    return Number.isFinite(observed) && Number.isFinite(expected) && expected > 0 &&
      Math.abs(observed - expected) > Math.max(10, expected * .25);
  }

  function createHeadingFilter(steadySpread = 5, recoverAutomatically = false) {
    const headings = [];
    const rotations = [];
    let accepted = null, candidate = null, previousRate = null, recovery = null;
    let needsStableHeading = false;

    function pause() {
      headings.length = rotations.length = 0;
      candidate = previousRate = recovery = null;
    }
    function reset() {
      pause();
      accepted = null;
      needsStableHeading = false;
    }
    function interrupt() {
      pause();
      needsStableHeading = recoverAutomatically;
    }

    function stableAgain(heading, time) {
      const delta = recovery ? signedTurn(recovery.anchor, heading) : 0;
      if (!recovery || time <= recovery.last || time - recovery.last > 280 ||
          Math.max(recovery.max, delta) - Math.min(recovery.min, delta) > 3) {
        recovery = { anchor:heading, since:time, last:time, kept:time, min:0, max:0, samples:1 };
      } else {
        recovery.last = time;
        recovery.min = Math.min(recovery.min, delta);
        recovery.max = Math.max(recovery.max, delta);
        if (time - recovery.kept >= 50) {
          recovery.kept = time;
          recovery.samples++;
        }
      }
      if (time - recovery.since < 650 || recovery.samples < 6) return false;
      // Start the normal median/steadiness filter afresh; never reuse the old direction.
      reset();
      return true;
    }

    function recordRotation(rate, time) {
      if (!Number.isFinite(rate)) { previousRate = null; return; }
      while (rotations.length && rotations[0].time < time - 650) rotations.shift();
      const elapsed = time - previousRate?.time;
      // Never count an interval in which the browser stopped sending motion samples.
      if (elapsed > 0 && elapsed <= 100) {
        // Clockwise compass headings increase in the opposite direction to alpha.
        const degrees = -(rate + previousRate.rate) * elapsed / 2000;
        rotations.push({ time, degrees });
      }
      previousRate = { rate, time };
    }

    function read(heading, time) {
      if (needsStableHeading && !stableAgain(heading, time)) return { heading:null, steady:false, jumped:true };
      const delta = accepted ? signedTurn(accepted.heading, heading) : 0;
      const change = Math.abs(delta);
      if (change >= jumpLimit) {
        if (!candidate || Math.abs(signedTurn(candidate.heading, heading)) > 10) candidate = { heading, time };
        const elapsed = time - candidate.time;
        const from = Math.max(accepted.time - 70, candidate.time - 350);
        const degrees = rotations.reduce((sum, sample) =>
          sample.time >= from && sample.time <= candidate.time + 120 ? sum + sample.degrees : sum, 0);
        // Repeated compass readings can all share the same error. A short burst of
        // rotation around the screen's Z axis independently confirms a real turn.
        headings.length = 0;
        const agrees = change >= 175 || Math.sign(delta) === Math.sign(degrees);
        if (!agrees || elapsed < 65 || elapsed > 280 || Math.abs(degrees) < change * .7) {
          if (!recoverAutomatically || !stableAgain(heading, time))
            return { heading:null, steady:false, jumped:true };
        }
      }
      accepted = { heading, time };
      candidate = recovery = null;

      while (headings.length && headings[0].time < time - headingWindow) headings.shift();
      const last = headings.at(-1);
      if (last && time - last.time < 55) last.heading = heading;
      else headings.push(accepted);
      const offsets = headings.map(sample => signedTurn(heading, sample.heading)).sort((a, b) => a - b);
      const middle = Math.floor(offsets.length / 2);
      const median = offsets.length % 2 ? offsets[middle] : (offsets[middle - 1] + offsets[middle]) / 2;
      return {
        heading:normalise(heading + median),
        steady:offsets.length >= 3 && offsets.at(-1) - offsets[0] <= steadySpread,
        jumped:false
      };
    }

    return { read, recordRotation, interrupt, pause, reset };
  }

  // A brief wobble, a tilted phone or a dropped sensor sample isn't a new arrival.
  // The heading filter already requires three consistent samples before entry.
  function createAlignmentCue(limit, exitPadding = 1, repeatDelay = 1500, settleTime = 0) {
    let latched, outsideSince, insideSince, lastTime, lastCue;
    function reset() {
      latched = false;
      insideSince = outsideSince = null;
      lastTime = lastCue = -Infinity;
    }
    function check(time, distance, steady) {
      if (!Number.isFinite(time) || !Number.isFinite(distance)) {
        insideSince = outsideSince = null;
        return false;
      }
      if (time <= lastTime) return false;
      if (time - lastTime > 350) insideSince = outsideSince = null;
      lastTime = time;
      if (distance > limit + exitPadding) {
        insideSince = null;
        if (outsideSince === null) outsideSince = time;
        if (time - outsideSince >= 400) latched = false;
        return false;
      }
      outsideSince = null;
      if (latched || !steady || distance > limit + 1e-9 || time - lastCue < repeatDelay) {
        insideSince = null;
        return false;
      }
      if (insideSince === null) insideSince = time;
      if (time - insideSince < settleTime) return false;
      latched = true;
      lastCue = time;
      return true;
    }
    reset();
    return { check, reset, latched: () => latched };
  }

  // These taps are driven by fresh readings, never by a repeating background timer.
  function createGuideCue(limit) {
    let lastReading, lastPulse;
    function reset() { lastReading = lastPulse = -Infinity; }
    function check(time, distance, aligned) {
      if (!Number.isFinite(time) || time <= lastReading || !Number.isFinite(distance) ||
          distance < 0 || distance > 180) return false;
      lastReading = time;
      if (aligned || distance <= limit + 1e-9) return false;
      // ~1.0s opposite Qibla to ~0.24s just outside exact alignment.
      const interval = 160 + 840 * Math.sqrt(distance / 180);
      if (time - lastPulse < interval) return false;
      lastPulse = time;
      return true;
    }
    reset();
    return { check, reset };
  }

  // A browser delivers several partially overlapping event streams. Keep one
  // north frame per stable session, never blend duplicate/different frames.
  function createWebHeadingAdapter() {
    const filter = createHeadingFilter(3.2, true);
    let source, heardAt, prohibitedAt, anchor, lastTime, steadySince, motionAt;
    const rotation = [];
    function reset() {
      filter.reset();
      source = anchor = motionAt = null;
      rotation.length = 0;
      heardAt = prohibitedAt = lastTime = steadySince = -Infinity;
    }
    function read(event, time, portrait = true) {
      if (!Number.isFinite(time) || time <= lastTime) return null;
      const vendor = Number.isFinite(event.webkitCompassHeading);
      const absolute = event.absolute === true || event.type === 'deviceorientationabsolute';
      if (!vendor && !absolute) return null; // Relative yaw is not a compass.
      const key = vendor ? 'webkit' : 'absolute';
      const candidate = vendor ? event.webkitCompassHeading : event.alpha;
      if (source && (source !== key || time - heardAt > 660)) {
        if (source !== key && time - heardAt <= 660) return null;
        filter.reset();
        steadySince = -Infinity;
      }
      source = key; heardAt = lastTime = time;
      const level = Number.isFinite(event.beta) && Number.isFinite(event.gamma) ?
        Math.cos(event.beta * rad) * Math.cos(event.gamma * rad) : null;
      const accuracy = vendor && Number.isFinite(event.webkitCompassAccuracy)
        ? event.webkitCompassAccuracy : null;
      const invalid = !Number.isFinite(candidate) || candidate < 0 || candidate >= 360;
      const tooTilted = !portrait || (level !== null && level < Math.cos(48 * rad));
      if (invalid || tooTilted || (vendor && accuracy !== null && (accuracy < 0 || accuracy > 45))) {
        filter.interrupt();
        steadySince = -Infinity;
        return { time, heading:null, portrait, accuracy, tilted:tooTilted, levelKnown:level !== null,
          reason:tooTilted ? 'posture' : 'uncertain' };
      }
      // In the supported top-edge posture, the north heading of screen +Y in
      // the W3C Z-X'-Y'' rotation is -alpha. For WebKit use its magnetic field.
      const raw = normalise(vendor ? candidate : -candidate);
      const row = filter.read(raw,time);
      if (row.jumped) prohibitedAt = time;
      // Repeated suspicious values may restore an estimated pointer, not
      // verification. An exact re-entry needs the same genuinely stable data.
      const nearAnchor = anchor !== null && Math.abs(signedTurn(anchor,raw)) <= 8;
      const travel = rotation.length >= 3 ? rotation.slice(1).reduce((sum,row,i)=>{
        const prev=rotation[i], span=row.time-prev.time;
        return span>=0 && span<=120 ? sum-(prev.rate+row.rate)*span/2000 : sum;
      },0) : 0;
      const observed = motionAt && time - motionAt.time >= 180 ?
        signedTurn(motionAt.heading,raw) : 0;
      if (nearAnchor || (Number.isFinite(prohibitedAt) && Math.abs(travel) >= 10 &&
          Math.sign(travel) === Math.sign(observed) && Math.abs(observed-travel) <= 6))
        prohibitedAt = -Infinity;
      if (!motionAt || time-motionAt.time>=410) motionAt={time,heading:raw};
      const quarantine = Number.isFinite(prohibitedAt) && !nearAnchor;
      if (!row.steady || row.jumped || quarantine) steadySince = -Infinity;
      else if (!Number.isFinite(steadySince)) steadySince = time;
      const steady = row.steady && time - steadySince >= 170;
      const flat = level !== null && level >= Math.cos(22 * rad);
      const confirmed = vendor && steady && flat && Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 2;
      if (steady && !quarantine) anchor = raw;
      return { ...row,time,arrival:time,rawHeading:raw,portrait,accuracy,levelKnown:level !== null,flatForAlignment:flat,
        northFrame:vendor?'magnetic':'unknown',confirmed,alignmentReady:confirmed,
        estimated:!confirmed,reason:row.jumped?'settling':quarantine?'uncertain':'' };
    }
    reset();
    function recordRotation(rate,time) {
      filter.recordRotation(rate,time);
      if (!Number.isFinite(rate) || !Number.isFinite(time) || (rotation.length && time <= rotation.at(-1).time)) return;
      rotation.push({rate,time});
      while (rotation[0]?.time < time-410)rotation.shift();
    }
    return { read, reset, recordRotation };
  }

  // Evidence may change at sensor cadence. A single settled note, rather
  // than successive corrective commands, is the public presentation layer.
  function createGuidanceNotice(dwell = 1000) {
    let value, since, displayed;
    function reset() { value = ''; since = null; displayed = ''; }
    function read(time, next) {
      if (value !== next) { value = next; since = time; }
      if (!next) { displayed = ''; return ''; }
      if (next === 'permission' || next === 'reference') return next;
      if (time - since >= dwell) displayed = next;
      return displayed && displayed === next ? displayed : '';
    }
    reset();
    return { read, reset };
  }

  const androidHeadingTimeout = 620;
  const magneticPairWhileStill = 220;
  const magneticCarryTurn = 2;
  const nominalHeadingWindow = 278;
  const slowHeadingWindow = 555;

  // A quick, provisional pointer and a confirmed alignment are deliberately
  // separate. Vendor accuracy reports and the second magnetic reading refine
  // confidence; they are not a switch for displaying a plausible turn.
  const statusAllowsFused = quality => quality !== -1;

  // Worst-case distance in either documented north frame, including its
  // numeric error cone, so ambiguity cannot manufacture a green signal.
  function fusedAlignmentDistance(a, b, error, target) {
    if (![a,b,error,target].every(Number.isFinite) || error <= 0 || error > 180) return Infinity;
    return Math.max(Math.abs(signedTurn(a,target)),Math.abs(signedTurn(b,target))) + error;
  }

  function createAndroidHeadingGate() {
    const motion = [], observations = [];
    let clockOffset, lastTime, current, first, signal, magneticSignal, marginalSignal, platformSignal, fusedSignal, visible, recoveryWait, shown;
    let rejectedJump = null;
    function reset() {
      rejectedJump = null;
      clockOffset = Infinity;
      lastTime = -Infinity;
      pause();
    }
    function pause(wait = 0) {
      motion.length = observations.length = 0;
      current = first = signal = magneticSignal = marginalSignal = platformSignal = fusedSignal = shown = null;
      visible = false;
      recoveryWait = wait;
    }
    function unconfirm(input, noContact = false) {
      signal = platformSignal = fusedSignal = null;
      if (input !== 'rotation' || noContact) magneticSignal = marginalSignal = null;
    }
    function reject(reason) {
      pause(reason === 'jump' ? 160 : 0);
      return { heading:null, reason, steady:false, confirmed:false };
    }
    function recordRotation(rate, time) {
      if (!Number.isFinite(rate) || Math.abs(rate) > 2000 || !Number.isFinite(time) ||
          time <= (motion.at(-1)?.time ?? -Infinity)) return;
      motion.push({ time, rate:-rate });
      while (motion[0]?.time < time - 540 || motion.length > 76) motion.shift();
    }
    function observedTurn(from, to) {
      if (!(to > from) || motion.length < 2 || motion[0].time > from + 35 || motion.at(-1).time < to - 42)
        return null;
      let turn = 0, where = from;
      for (let i = 0; i < motion.length; i++) {
        const item = motion[i], next = motion[i + 1];
        const finish = Math.min(to, next?.time ?? to);
        if (finish <= where) continue;
        if (next && next.time - item.time > 95) return null;
        turn += (finish - where) * (next ? (item.rate + next.rate) / 2 : item.rate) / 1000;
        where = finish;
        if (where >= to) break;
      }
      return turn;
    }

    function read(sample, arrival, field, inspect) {
      const { time, receivedAt, heading, level, portrait, accuracy, quality, weakMagnetic,
        fieldAge, fieldTime, fieldMicrotesla, fieldDip, magneticHeading, magneticQuality, separateReference,
        platformTime, platformHeading, platformAccuracy,
        fusedTime, fusedHeading, fusedAccuracy, fusedConservative } = sample;
      if (!Number.isFinite(time) || !Number.isFinite(receivedAt) || !Number.isFinite(arrival) ||
          time <= lastTime) return { ignored:true };
      if (receivedAt < time - 1 || receivedAt - time > 240) return reject('stale');
      clockOffset = Math.min(clockOffset, arrival - receivedAt);
      const age = arrival - (time + clockOffset);
      const gap = time - lastTime;
      lastTime = time;
      if (age < -1 || age > 370) return reject('stale');
      if (!portrait || !Number.isFinite(level) || level < Math.cos(48 * rad)) return reject('tilt');
      if (!Number.isFinite(heading) || heading < 0 || heading >= 360) return reject('invalid');
      if (current && gap > 230) pause();

      const motionNow = motion.at(-1);
      const yaw = motionNow && Math.abs(time - motionNow.time) <= 75 ? Math.abs(motionNow.rate) : null;
      const elapsed = current ? time - current.time : 0;
      const delta = current ? signedTurn(current.raw, heading) : 0;
      const turnRate = elapsed > 0 ? Math.abs(delta / elapsed * 1000) : 0;
      const quiet = yaw === null || yaw <= 9;
      const magneticFresh = Number.isFinite(fieldAge) && fieldAge <= (quiet ? magneticPairWhileStill : 90);
      const compensated = magneticFresh && Number.isFinite(fieldTime) && fieldTime <= time
        ? (Math.abs(time - fieldTime) < 2 ? 0 : observedTurn(fieldTime, time)) : null;
      const magneticNow = magneticFresh && Number.isFinite(magneticHeading) && (quiet || compensated !== null)
        ? normalise(magneticHeading + (compensated ?? 0)) : null;
      const disagreement = magneticNow === null ? null : Math.abs(signedTurn(heading, magneticNow));
      const fieldDoubt = fieldLooksDistorted(fieldMicrotesla, field?.strength) ||
        (Number.isFinite(field?.dip) && Number.isFinite(fieldDip) && Math.abs(field.dip - fieldDip) > 19) ||
        (disagreement !== null && disagreement > 11);
      let motionDoubt = false;
      if (current) {
        const turn = observedTurn(current.time, time);
        const instantTurn = yaw !== null && yaw >= 150 && Math.sign(delta) === Math.sign(motionNow.rate) &&
          Math.abs(delta) <= 3 + yaw * elapsed * .0012;
        const consistentTurn = instantTurn || (turn !== null && Math.abs(delta - turn) <= Math.max(7, Math.abs(turn) * .55));
        if (Math.abs(delta) > Math.max(17, 6 + elapsed * .29) && !consistentTurn) {
          rejectedJump ??= { anchor:current.raw, time };
          return reject('jump');
        }
        if (rejectedJump && consistentTurn && Math.abs(delta) >= 3 && Math.abs(turn ?? 0) >= 3) rejectedJump = null;

        const older = observations.find(row => row.time >= time - 205 && row.time <= time - 125);
        if (older) {
          const swept = observedTurn(older.time, time);
          const moved = signedTurn(older.raw, heading);
          if (swept !== null && Math.abs(swept) < 150)
            motionDoubt = Math.abs(moved - swept) > Math.max(9.5, Math.abs(swept) * .55);
        }
      }

      const before = observations.slice(-3);
      const steps = before.slice(1).map((row, index) => signedTurn(before[index].raw, row.raw));
      if (before.length) steps.push(signedTurn(before.at(-1).raw, heading));
      const walked = steps.reduce((total, step) => total + step, 0);
      const path = steps.reduce((total, step) => total + Math.abs(step), 0);
      const deliberateSmallTurn = steps.length >= 3 && Math.abs(walked) >= .65 &&
        Math.abs(walked) >= path * .86 && (yaw === null || yaw >= 1.6);
      const moving = deliberateSmallTurn || (yaw !== null && yaw >= 8);
      current = { raw:heading, time };
      observations.push(current);
      while (observations[0]?.time < time - slowHeadingWindow || observations.length > 32) observations.shift();
      if (!first) first = { time, frames:0 };
      first.frames++;
      if (!visible && first.frames >= (recoveryWait ? 3 : 2) &&
          time - first.time >= (recoveryWait || 23)) visible = true;

      // Don't infer an unstable heading just because Android delivers fewer
      // frames. Preserve the quick window on a fast stream, or reach back for
      // five distinct samples in a still bounded, gap-checked window.
      const recent = observations.filter(row => time - row.time <= nominalHeadingWindow);
      const sampleWindow = recent.length >= 5 ? recent : observations.slice(-5);
      const offsets = sampleWindow.map(row => signedTurn(heading, row.raw)).sort((a, b) => a - b);
      const middle = values => (values[Math.floor((values.length - 1) / 2)] + values[Math.ceil((values.length - 1) / 2)]) / 2;
      const centralSpread = values => {
        const trim = Math.floor(values.length / 4);
        return values[values.length - 1 - trim] - values[trim];
      };
      const center = normalise(heading + middle(offsets));
      // Keep a robust circular centre for a noisy stationary phone. Drive the
      // visual pointer toward it continuously, never switch raw/median on a
      // single wobble. A real turn (even a slow deliberate one) gets a fast
      // path; the audio detents still consume the untouched angular samples.
      if (shown === null) shown = heading;
      else {
        const target = moving || offsets.length < 3 ? heading : center;
        const change = signedTurn(shown, target);
        const fast = moving && Math.max(yaw ?? 0, turnRate) >= 95;
        const gain = fast ? 1 : 1 - Math.exp(-elapsed / (moving ? 36 : 142));
        if (moving || Math.abs(change) >= .18) shown = normalise(shown + change * gain);
      }
      const sufficientWindow = sampleWindow.length >= 5 && time - sampleWindow[0].time >= 185 &&
        sampleWindow.every((row, index) => index === 0 || row.time - sampleWindow[index - 1].time <= 180);
      const steady = sufficientWindow && quiet && !moving && !motionDoubt &&
        centralSpread(offsets) <= 3.3 && offsets.at(-1) - offsets[0] <= 8;
      const flat = level >= Math.cos(20 * rad);
      const accurate = Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 10.02;
      const reportedQuality = Number.isFinite(quality) ? quality >= 2 : disagreement !== null && disagreement <= 7;
      const fine = accurate && reportedQuality && !fieldDoubt && !motionDoubt &&
        flat && (!weakMagnetic || quality === 3);

      function accumulate(prior, valid) {
        if (!valid) return null;
        if (!prior) return { time, arrival, frames:1 };
        prior.frames++;
        return prior;
      }
      signal = accumulate(signal, fine);
      const knownRaw = Number.isFinite(magneticQuality) && magneticQuality >= 2;
      const goodRaw = knownRaw || (!Number.isFinite(magneticQuality) && !weakMagnetic && quality !== 0);
      const fieldModel = Number.isFinite(field?.strength) && Number.isFinite(field?.dip);
      const strengthKnown = Number.isFinite(fieldMicrotesla);
      const dippingKnown = Number.isFinite(fieldDip);
      const strengthFits = strengthKnown && fieldModel &&
        Math.abs(fieldMicrotesla - field.strength) <= Math.max(5.5, field.strength * .13);
      const dipFits = dippingKnown && fieldModel && Math.abs(fieldDip - field.dip) <= 11;
      const physicalField = strengthKnown && dippingKnown && fieldMicrotesla >= 20 &&
        fieldMicrotesla <= 75 && Math.abs(fieldDip) < 84;
      const expectedField = strengthFits && dipFits;
      const measuredWrongField = fieldModel && ((strengthKnown && !strengthFits) || (dippingKnown && !dipFits));
      const conflictingPair = disagreement !== null && disagreement > 6.8;
      const rawUnsafe = separateReference !== true || quality === -1 || !goodRaw || !flat ||
        fieldDoubt || motionDoubt || !fieldModel || measuredWrongField || conflictingPair ||
        (strengthKnown && dippingKnown && !physicalField);
      const eligibleRaw = !rawUnsafe && !moving && quiet && expectedField;
      const freshStamp = Number.isFinite(fieldTime) && fieldTime <= time + 48 &&
        Math.abs(time - fieldTime) <= magneticPairWhileStill;
      const plausiblePair = eligibleRaw && freshStamp && disagreement !== null;
      // A temporary missing pair or a tiny motion is not contradictory evidence.
      // It must not add a witness or restart the initial confidence check.
      const withinConfirmedMotion = prior => !!prior && time - prior.last <= magneticPairWhileStill &&
        Math.abs(signedTurn(prior.heading, heading)) <= magneticCarryTurn;
      if (rawUnsafe || (!plausiblePair && !withinConfirmedMotion(magneticSignal))) magneticSignal = null;
      if (plausiblePair && (!magneticSignal || fieldTime > magneticSignal.last)) {
        if (!magneticSignal || fieldTime - magneticSignal.last > magneticPairWhileStill)
          magneticSignal = { time, arrival, last:fieldTime, count:0, refs:[], heading, verifiedAt:null };
        magneticSignal.count++;
        magneticSignal.last = fieldTime;
        magneticSignal.heading = heading;
        magneticSignal.refs.push({ time:fieldTime, heading:magneticNow });
        while (magneticSignal.refs[0]?.time < time - 820 || magneticSignal.refs.length > 26)
          magneticSignal.refs.shift();
      }
      const referenceOffsets = (magneticSignal?.refs ?? [])
        .map(row => signedTurn(heading, row.heading)).sort((a, b) => a - b);
      const recentCentresAgree = referenceOffsets.length >= 3 && centralSpread(referenceOffsets) <= 2.8 &&
        Math.abs(middle(referenceOffsets) - middle(offsets)) <= 3.2;
      const magneticReady = plausiblePair && magneticSignal?.count >= 5 && time - magneticSignal.time >= 680 &&
        arrival - magneticSignal.arrival >= 505 && sufficientWindow && recentCentresAgree;
      if (magneticReady) magneticSignal.verifiedAt = time;
      const previouslyVerified = Number.isFinite(magneticSignal?.verifiedAt);
      // After a genuine strict lock, a brief old spread/offset spike must not
      // revoke an independently witnessed tight new heading. This limited carry
      // uses several of its own fresh raw events, never only a steady gyro.
      const shortRefs = (magneticSignal?.refs ?? []).filter(row => time - row.time <= 310 &&
        Math.abs(signedTurn(heading,row.heading)) <= 2.8);
      const shortOffsets = shortRefs.map(row => signedTurn(heading,row.heading)).sort((a,b)=>a-b);
      const freshTightCarry = previouslyVerified && time - magneticSignal.verifiedAt <= 520 &&
        plausiblePair && steady && disagreement <= 4.5 && shortRefs.length >= 3 &&
        shortRefs.at(-1).time - shortRefs[0].time >= 100 && time - shortRefs.at(-1).time <= 100 &&
        centralSpread(shortOffsets) <= 2.0 && Math.abs(middle(shortOffsets) - middle(offsets)) <= 2.4;
      const retained = !rawUnsafe && previouslyVerified && withinConfirmedMotion(magneticSignal) &&
        (recentCentresAgree || freshTightCarry);
      const retainedTight = retained && !recentCentresAgree;
      // WMM describes the regional field, not the exact indoor measurement.
      // For an absent accuracy estimate only, corroborate a small departure in
      // one field component. Require a good separately timed raw magnetometer,
      // recent quiet gyro, closer agreement, flatter posture and a longer window.
      const strengthError = Math.abs(fieldMicrotesla - field?.strength);
      const dipError = Math.abs(fieldDip - field?.dip);
      const marginalField = measuredWrongField && physicalField &&
        ((!strengthFits && strengthError <= Math.max(7.5, field.strength * .17) && dipError <= 7) ||
         (!dipFits && dipError <= 15 && strengthError <= Math.max(3, field.strength * .08)));
      // A strict-fit witness is also safe for the longer, more demanding path.
      // Do not reset both clocks when only the strict WMM boundary is crossed.
      const marginalPair = physicalField && (expectedField || marginalField) &&
        separateReference === true && quality !== -1 &&
        knownRaw && !weakMagnetic && !fieldDoubt && !motionDoubt &&
        (!Number.isFinite(accuracy) || accuracy <= 0) && level >= Math.cos(12 * rad) &&
        steady && yaw !== null && yaw <= 3.5 && centralSpread(offsets) <= 2.4 &&
        offsets.at(-1) - offsets[0] <= 4.5 &&
        freshStamp && Number.isFinite(fieldAge) && fieldAge <= 100 &&
        Math.abs(fieldAge - Math.abs(time - fieldTime)) <= 2 &&
        disagreement !== null && disagreement <= 2.8;
      if (!marginalPair) marginalSignal = null;
      else if (!marginalSignal || fieldTime > marginalSignal.last) {
        if (!marginalSignal || fieldTime - marginalSignal.last > 155 ||
            Math.abs(signedTurn(marginalSignal.anchor, heading)) > 3.4)
          marginalSignal = { time, arrival, last:fieldTime, count:0, refs:[], anchor:heading, seenMarginal:false };
        marginalSignal.count++;
        marginalSignal.seenMarginal ||= marginalField;
        marginalSignal.last = fieldTime;
        marginalSignal.refs.push({ time:fieldTime, heading:magneticNow });
        while (marginalSignal.refs[0]?.time < time - 920 || marginalSignal.refs.length > 32)
          marginalSignal.refs.shift();
      }
      const marginalOffsets = (marginalSignal?.refs ?? [])
        .map(row => signedTurn(heading, row.heading)).sort((a, b) => a - b);
      const marginalReady = marginalPair && marginalSignal.seenMarginal && marginalSignal.count >= 10 &&
        time - marginalSignal.time >= 1250 && arrival - marginalSignal.arrival >= 1000 &&
        marginalOffsets.length >= 5 && centralSpread(marginalOffsets) <= 1.65 &&
        Math.abs(middle(marginalOffsets) - middle(offsets)) <= 2.1;
      // Android's optional true-north heading has its own numerical error
      // estimate. Compare in the same north frame; use unique native samples,
      // and do not let a low reported error override physical contradictions.
      const hasPlatform = Number.isFinite(platformHeading) && platformHeading >= 0 && platformHeading < 360 &&
        Number.isFinite(platformAccuracy) && platformAccuracy > 0 && platformAccuracy <= 2 &&
        Number.isFinite(platformTime) && Math.abs(time - platformTime) <= 115 &&
        Number.isFinite(field?.declination);
      const platformDifference = hasPlatform
        ? Math.abs(signedTurn(heading + field.declination, platformHeading)) : null;
      const platformConflict = platformDifference !== null && platformDifference > 3.5;
      const platformPair = hasPlatform && platformDifference <= 2.5 && steady && flat &&
        quality >= 2 && !weakMagnetic && !motionDoubt && !fieldDoubt && !conflictingPair &&
        (!strengthKnown || strengthFits) && (!dippingKnown || Math.abs(fieldDip) < 84);
      if (!platformPair) platformSignal = null;
      else if (!platformSignal || platformTime > platformSignal.last) {
        if (!platformSignal || platformTime - platformSignal.last > 220)
          platformSignal = { start:time, arrival, last:platformTime, count:0 };
        platformSignal.last = platformTime;
        platformSignal.count++;
      }
      const platformReady = platformPair && platformSignal.count >= 3 &&
        time - platformSignal.start >= 420 && arrival - platformSignal.arrival >= 320;
      // Play Services does not expose whether this sample used true or
      // magnetic north. Represent both, never silently choose either frame.
      const freshFused = Number.isFinite(fusedHeading) && fusedHeading >= 0 && fusedHeading < 360 &&
        Number.isFinite(fusedAccuracy) && fusedAccuracy > 0 && fusedAccuracy < 180 &&
        Number.isFinite(fusedTime) && Math.abs(time - fusedTime) <= 170 && Number.isFinite(field?.declination);
      const declination = field?.declination ?? 0;
      const fusedAsTrue = freshFused ? fusedHeading : null;
      const fusedAsMagnetic = freshFused ? normalise(fusedHeading + declination) : null;
      // Display is in magnetic coordinates until the existing render conversion.
      const fusedCenter = freshFused ? normalise(fusedHeading - declination / 2) : null;
      const fusedDelta = freshFused ? Math.abs(signedTurn(heading, fusedCenter)) : null;
      const ordinaryEstimate = freshFused && fusedAccuracy + Math.abs(declination) / 2 <= 18 &&
        flat && quiet && !moving && !motionDoubt && fusedDelta <= 20;
      const absoluteField = strengthKnown && dippingKnown && !physicalField;
      const conservative = Number.isFinite(fusedConservative) && fusedConservative >= fusedAccuracy
        ? fusedConservative : null;
      const fusedPair = ordinaryEstimate && steady && conservative !== null && conservative <= 2 &&
        !absoluteField && !platformConflict && statusAllowsFused(quality) && !conflictingPair && fusedDelta <= 8;
      if (!ordinaryEstimate) fusedSignal = null;
      else if (!fusedSignal || fusedTime > fusedSignal.last) {
        if (!fusedSignal || fusedTime - fusedSignal.last > 220 ||
            Math.abs(signedTurn(fusedSignal.firstHeading, fusedCenter)) > 3.3)
          fusedSignal = { start:time, arrival, last:fusedTime, count:0, exactStart:null, exactCount:0,
            firstHeading:fusedCenter };
        fusedSignal.last = fusedTime;
        fusedSignal.count++;
        if (fusedPair) {
          fusedSignal.exactStart ??= time;
          fusedSignal.exactCount++;
        }
      }
      if (fusedSignal && !fusedPair) {
        fusedSignal.exactStart = null;
        fusedSignal.exactCount = 0;
      }
      const fusedReady = fusedPair && fusedSignal.exactCount >= 4 && time - fusedSignal.exactStart >= 440 &&
        arrival - fusedSignal.arrival >= 350;
      const fusedEstimateReady = ordinaryEstimate && fusedSignal.count >= 3 && time - fusedSignal.start >= 230;
      const motionReference = rejectedJump && observations.find(row => time - row.time >= 200 && time - row.time <= 300);
      const motionTravel = motionReference ? observedTurn(motionReference.time,time) : null;
      const headingTravel = motionReference ? signedTurn(motionReference.raw,heading) : 0;
      if (rejectedJump && (Math.abs(signedTurn(rejectedJump.anchor, heading)) <= 8 ||
          (motionTravel !== null && Math.abs(motionTravel) >= 5 &&
           Math.sign(motionTravel) === Math.sign(headingTravel) && Math.abs(motionTravel-headingTravel) <= 5) ||
          (platformReady && platformDifference <= 1.25) || (fusedReady && fusedDelta <= 2))) rejectedJump = null;
      const discontinuity = rejectedJump !== null;
      const reportedReady = signal?.frames >= 5 && time - signal.time >= 345 && arrival - signal.arrival >= 240;
      const checkedBy = platformConflict || discontinuity ? null : platformReady ? 'platform' : reportedReady ? 'reported' :
        magneticReady || retained || marginalReady ? 'magnetic' : fusedReady ? 'fused' : null;
      // Already-corroborated ordinary Android headings remain preferred. The
      // optional estimate helps a normal phone even when its vendor has no error reading.
      const useFused = fusedEstimateReady && (checkedBy === 'fused' || !checkedBy);
      const alignmentReady = !platformConflict && !discontinuity && (platformReady || reportedReady || magneticReady || marginalReady || fusedReady);
      const alignmentHint = checkedBy ? '' : platformConflict || fieldDoubt || conflictingPair
        ? 'disagreement' : eligibleRaw || marginalPair || platformPair ? 'checking' : 'uncertain';
      const confidenceWhy = checkedBy ? null : rawUnsafe || platformConflict ? 'field' :
        !freshStamp || disagreement === null ? 'pair' : !recentCentresAgree && magneticSignal?.count >= 5 ? 'history' :
        moving || !quiet ? 'motion' : 'pending';
      if (inspect) inspect({
        fine, moving, checkedBy, fusedEstimate:useFused, retainedTight,
        pairMissing: separateReference === true && (!freshStamp || magneticNow === null),
        fieldFit: !fieldModel ? 'no-model' : !strengthKnown || !dippingKnown ? 'incomplete' :
          expectedField ? 'inside' : !strengthFits && !dipFits ? 'both' : !strengthFits ? 'strength' : 'dip',
        fieldSeverity: !fieldModel || !strengthKnown || !dippingKnown ? null :
          !physicalField ? 'absolute' : expectedField ? null : marginalField ? 'bounded' : 'strong',
        pairAgreement: separateReference === true && freshStamp && disagreement !== null
          ? disagreement <= 2.8 ? 'tight' : disagreement <= 6.8 ? 'moderate' : 'conflict' : null,
        quietGyro: yaw !== null && yaw <= 3.5,
        flat12: level >= Math.cos(12 * rad),
        agree: plausiblePair || marginalPair,
        disagree: disagreement !== null && disagreement > 6.8,
        witnesses: Math.max(magneticSignal?.count ?? 0, marginalSignal?.count ?? 0),
        boundedPair: marginalPair, boundedReady: marginalReady,
        boundedWitnesses: marginalSignal?.count ?? 0,
        boundedWindowSteps: marginalPair ? Math.floor((time - marginalSignal.time) / 250) : 0
      });
      if (!visible) return { heading:null, reason:'checking', steady:false, confirmed:false, flatForAlignment:flat };

      return { heading:useFused ? fusedCenter : shown, center:useFused ? fusedCenter : center,
        rawHeading:heading, steady, moving, flatForAlignment:flat, fusedEstimate:useFused,
        fusedAsTrue:useFused ? fusedAsTrue : null, fusedAsMagnetic:useFused ? fusedAsMagnetic : null,
        fusedError:useFused ? (checkedBy === 'fused' ? conservative : fusedAccuracy) : null,
        platformAccuracy: checkedBy === 'platform' ? platformAccuracy : null,
        platformHeading: checkedBy === 'platform' ? platformHeading : null, speed:yaw ?? turnRate, reason:'', confirmed:checkedBy !== null, alignmentReady, checkedBy, alignmentHint, confidenceWhy, time };
    }

    reset();
    return { read, recordRotation, reset, pause, unconfirm };
  }

  // The same raw and smoothed bounds apply to green and exact feedback.
  // A tiny movement can be tolerated briefly only while still within range.
  function createAlignmentIndicator(limit) {
    let entering, leaving, latest, lit;
    function reset() {
      entering = leaving = null;
      latest = -Infinity;
      lit = false;
    }
    function check(time, distance, reliable, steady, moving, canEnter = reliable, rawDistance = distance) {
      if (!Number.isFinite(time) || !Number.isFinite(distance) || !Number.isFinite(rawDistance) || !reliable) {
        reset();
        return false;
      }
      if (time <= latest) return lit;
      if (time - latest > 300) reset();
      latest = time;
      const inRange = Math.max(distance, rawDistance) <= limit + 1e-9;
      if (lit) {
        if (!inRange) {
          entering = leaving = null;
          lit = false;
        } else if (moving || !steady) {
          leaving ??= time;
          if (time - leaving >= (moving ? 145 : 230)) {
            entering = leaving = null;
            lit = false;
          }
        } else leaving = null;
      } else if (!canEnter || !steady || moving || !inRange) entering = null;
      else {
        entering ??= time;
        if (time - entering >= 108) lit = true;
      }
      return lit;
    }
    reset();
    return { check, reset };
  }

  // An arrival is a geometric visit, not every green/amber transition. Only
  // qualified readings can end it or request the exact cue. A single recheck
  // of native freshness may recover the haptic, but can never replay the sound.
  function createAndroidArrivalCue(limit) {
    let latched, outsideSince, lastTime, lastCue, lastRequest, retry, retried;
    function cancelRetry() { lastRequest = null; retry = false; }
    function reset() {
      latched = retried = false;
      outsideSince = null;
      lastTime = lastCue = -Infinity;
      cancelRetry();
    }
    function acknowledge(time, recheck) {
      if (time !== lastRequest) return;
      lastRequest = null;
      retry = recheck === true && !retried;
    }
    function check(time, distance, rawDistance, confirmed, ready, enabled) {
      if (!Number.isFinite(time) || !Number.isFinite(distance) || !Number.isFinite(rawDistance) || !confirmed) {
        outsideSince = null;
        return null;
      }
      if (time <= lastTime) return null;
      if (time - lastTime > 240) outsideSince = null;
      lastTime = time;
      if (Math.min(distance, rawDistance) > limit + 1) {
        outsideSince ??= time;
        if (time - outsideSince >= 400) { latched = false; cancelRetry(); }
        return null;
      }
      outsideSince = null;
      if (time - lastCue > 320) cancelRetry();
      if (!enabled || !ready || Math.max(distance, rawDistance) > limit + 1e-9) return null;
      if (!latched && time - lastCue >= 1500) {
        latched = true;
        retried = retry = false;
        lastCue = lastRequest = time;
        return 'arrival';
      }
      if (latched && retry && !retried && time - lastCue >= 46) {
        retry = false;
        retried = true;
        lastRequest = time;
        return 'haptic-recheck';
      }
      return null;
    }
    reset();
    return { check, acknowledge, cancelRetry, reset, latched:()=>latched };
  }

  // Angular, not timed: stockpiling skipped teeth would buzz after the hand
  // stops. A fast sweep coalesces at most two audible teeth per sensor frame
  // but only one short haptic at a time.
  function createTurnDetents(maxGap = 110) {
    let previous, previousTime, direction, travel, lastTick;
    function reset() {
      previous = null;
      previousTime = lastTick = -Infinity;
      direction = travel = 0;
    }
    function check(time, heading, distance, enabled, speed) {
      if (!enabled || !Number.isFinite(heading) || !Number.isFinite(distance) ||
          !Number.isFinite(time)) {
        reset();
        return 0;
      }
      if (time <= previousTime) return 0;
      if (previous === null || time - previousTime > 220) {
        reset();
        previous = heading;
        previousTime = time;
        return 0;
      }
      const delta = signedTurn(previous, heading);
      const elapsed = time - previousTime;
      previous = heading;
      previousTime = time;
      const step = distance <= 18 ? 2.4 : 4.6;
      if (Math.abs(delta) < .048) return 0;
      if (!direction) direction = Math.sign(delta);
      travel += delta * direction;
      // Reversal has a small dead band; side-to-side jitter can't wind a tooth.
      if (travel < -1.45) {
        direction = -direction;
        travel = -travel - 1.45;
      }
      if (travel < step) return 0;
      const crossed = Math.floor(travel / step);
      travel %= step;
      if (elapsed > maxGap || time - lastTick < 61) return 0;
      lastTick = time;
      return (crossed >= 2 || (Number.isFinite(speed) && speed >= 105)) ? 2 : 1;
    }
    reset();
    return { check, reset };
  }

  root.SalahCompass = { createAlignmentCue, createGuideCue, createHeadingFilter, signedTurn, qiblaGeodesic, fieldLooksDistorted,
    createWebHeadingAdapter, createGuidanceNotice, createAndroidHeadingGate, fusedAlignmentDistance, createAlignmentIndicator, createAndroidArrivalCue, createTurnDetents, androidHeadingTimeout };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SalahCompass;
})(typeof window !== 'undefined' ? window : globalThis);
