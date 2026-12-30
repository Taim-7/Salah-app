(function (root) {
  'use strict';

  const minute = 60000;
  const ishaReminderLead = 10 * minute;

  // An end warning is not a recommended time to wait for.
  function endOf(day, prayer, limit) {
    if (!day?.valid || !day[prayer]) return null;
    const end=({fajr:day.sunrise,dhuhr:day.asr,asr:day.trueSunset||day.maghrib,
      maghrib:day.isha,isha:limit==='third'?day.firstThird:day.midnight})[prayer];
    if (!end || !Number.isFinite(+end) || !(+end>+day[prayer]) ||
       ((prayer==='isha'||prayer==='maghrib') && day.ishaOverlapsFajr)) return null;
    return end;
  }
  // One banner and tone if the next pre-prayer notice coincides with this one.
  // The timetabled Maghrib is rounded up from the actual sunset.
  function forDisplay(alerts) {
    const merged=new Map(), omitted=new Set(), next={dhuhr:'asr',asr:'maghrib',maghrib:'isha'};
    for (const end of alerts.filter(a=>a.kind==='end')) {
      const b=alerts.find(a=>a.date===end.date && a.kind==='before' && a.event.key===next[end.event.key] &&
        Math.abs(a.at-end.at)<minute && Math.abs(a.target-end.target)<minute);
      if (b) {merged.set(end.id,{...end,before:b});omitted.add(b.id);}
    }
    return alerts.filter(a=>!omitted.has(a.id)).map(a=>merged.get(a.id)||a);
  }

  function collect(days, { getDay, allowFallback, prayers, config, timetable }) {
    const alerts = [];
    for (const date of days) {
      const day = getDay(date);
      if (!day.valid || (day.sourceFallback && !allowFallback(date))) continue;
      for (const prayer of prayers) {
        const target = +day[prayer.key];
        if (!Number.isFinite(target) || !day[prayer.key]) continue;
        const isha = prayer.key === 'isha';
        const end=endOf(day,prayer.key,config.ishaLimit);
        if (config.endReminderEnabled !== false && end && +end-15*minute >= target) {
          const endAt=+end, at=endAt-15*minute;
          const endEstimated=isha ? !!day.nightEstimated : prayer.key==='maghrib' && timetable.isEstimated(day,'isha');
          alerts.push({id:date+':'+prayer.key+':end',date,kind:'end',day,target:endAt,at,until:endAt,
            selectedThird:isha && config.ishaLimit==='third',event:{...prayer,at:day[prayer.key],estimated:endEstimated}});
        }
        if (isha && (!day.nextFajr || !timetable.ishaHasWindow(day, config.ishaLimit))) continue;
        const cutoff = isha ? timetable.ishaDeadline(day, config.ishaLimit) : null;
        const event = { ...prayer, at:day[prayer.key], estimated:timetable.isEstimated(day, prayer.key) };
        const id = date + ':' + prayer.key;
        alerts.push({ id, date, kind:'start', event, day, target, at:target,
          until:Math.min(cutoff ?? Infinity, target + 2 * minute) });
        if (config.reminderEnabled) alerts.push({
          id:id + ':before', date, kind:'before', event, day, target, at:target - config.reminderLead * minute, until:target
        });
      }
      if (day.firstThird) {
        const target = +day.firstThird;
        alerts.push({ id:date + ':first-third', date, kind:'third', day, target, at:target - ishaReminderLead, until:target });
      }
    }
    return alerts;
  }

  function androidEvent(alert, config) {
    const { id, date, kind, event, day, target, at, until } = alert;
    return {
      id, date, kind, prayer:event?.key || null, target, at, until,
      estimated:!!(kind === 'third' ? day.nightEstimated : event.estimated),
      source:day.sourceFallback ? 'local-fallback' : config.activeSource,
      isha:kind === 'third' && day.isha && !day.ishaOverlapsFajr ? +day.isha : null,
      muted:config.soundVolume === 0 || (kind === 'start' && config.soundChoice === 'off')
    };
  }

  function isIshaReminderDuringPrayer(alert, now) {
    return alert.kind === 'third' && !!alert.day.isha && !alert.day.ishaOverlapsFajr &&
      +alert.day.isha <= now && now < alert.target;
  }

  root.SalahAlerts = { collect, androidEvent, isIshaReminderDuringPrayer, endOf, forDisplay, minute };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SalahAlerts;
})(typeof window !== 'undefined' ? window : globalThis);
