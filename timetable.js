(function (root) {
  'use strict';

  const { SalahSolar: solar, SalahProviders: providers } = root;
  const angles = config => config.method === 'custom' ? [+config.fajrAngle, +config.ishaAngle] :
    config.method.split('-').map(Number);
  const following = key => providers.keyShift(key, 1);

  function localBaseDay(key, config, source, rule) {
    const { lat, lng } = config;
    if (source === 'tayba') return providers.taybaOneDay(key, lat, lng);
    const [fajr, isha] = angles(config);
    if (rule === 'tayba') return providers.hybridTwilightOneDay(key, lat, lng, fajr, isha);
    return solar.calculateDay(...key.split('-').map(Number), lat, lng, fajr, isha, rule);
  }

  function sourceDay(local, online, { useOnline = false, allowFallback = true } = {}) {
    if (!local?.valid || !useOnline) return local;
    if (!online?.valid) return { ...local, sourceFallback:true, sourcePending:!allowFallback };

    const fajr = online.fajr && online.fajr < local.sunrise ? online.fajr : null;
    const isha = online.isha && online.isha > local.maghrib ? online.isha : null;
    return {
      ...local, ...online, fajr, isha, sunrise:local.sunrise, dhuhr:local.dhuhr, asr:local.asr,
      maghrib:local.maghrib, trueFajr:fajr, fajrFallback:false, ishaFallback:false,
      fajrReason:fajr ? '' : 'AlAdhan Fajr is at or after the local sunrise time.',
      ishaReason:isha ? '' : 'AlAdhan Isha does not follow the local sunset time.'
    };
  }

  function completeDay(today, next) {
    return today?.valid ? solar.withNight(today, next?.sourcePending ? null : next) : today;
  }

  function localDay(key, config, source, rule) {
    return completeDay(localBaseDay(key, config, source, rule),
      localBaseDay(following(key), config, source, rule));
  }

  function isEstimated(day, name) {
    if (name === 'fajr') return !!(day.fajr && (day.fajrFallback || day.providerEstimate || day.sourceFallback));
    if (name === 'isha') return !!(day.isha && (day.ishaFallback || day.providerEstimate || day.sourceFallback));
    return false;
  }

  const ishaDeadline = (day, limit) => limit === 'third' ? day.firstThird : day.midnight;

  function ishaConflict(day, limit) {
    const deadline = ishaDeadline(day, limit);
    return !!(day.isha && deadline && day.isha >= deadline);
  }

  function ishaHasWindow(day, limit) {
    return !!day.isha && !day.ishaOverlapsFajr && !ishaConflict(day, limit);
  }

  function prayerEvent(day, prayer, limit) {
    if (!day?.valid || day.sourcePending || prayer.key === 'sunrise' || !day[prayer.key] ||
        (prayer.key === 'isha' && !ishaHasWindow(day, limit))) return null;
    const end = prayer.key === 'isha' ? ishaDeadline(day, limit) :
      day[{ fajr:'sunrise', dhuhr:'asr', asr:'maghrib', maghrib:'isha' }[prayer.key]];
    const twilightFallback = day.sourceFallback && (prayer.key === 'fajr' || prayer.key === 'isha');
    return { ...prayer, at:day[prayer.key], end, estimated:isEstimated(day, prayer.key), sourceFallback:!!twilightFallback };
  }

  root.SalahTimetable = {
    angles, localBaseDay, localDay, sourceDay, completeDay, isEstimated, ishaDeadline,
    ishaConflict, ishaHasWindow, prayerEvent
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SalahTimetable;
})(typeof window !== 'undefined' ? window : globalThis);
