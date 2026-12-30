(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const native = window.SalahNative;
  let nativeReady = false, nativeVisible = true;
  const defaults = {
    useDeviceLocation: true, permissionSetupDone: false, method: '15-13', fajrAngle: 15, ishaAngle: 13,
    ishaLimit: 'half', highLatRule: 'tayba',
    activeSource: 'hybrid-red', soundChoice: 'adhan-abu-bakr', soundVolume: 40,
    reminderLead: 15, reminderEnabled: true, endReminderEnabled:true, soundRepeat: false, qiblaSound: true,
    fastingView: 'week', language: 'en', layout: 'timeline', accent: 'midnight', iconChoice: 'minaret'
  };
  const names = [
    { key: 'fajr', en: 'Fajr', ar: 'الفجر', icon: 'sun-horizon', desc: 'Dawn' },
    { key: 'sunrise', en: 'Sunrise', ar: 'الشروق', icon: 'sunrise', desc: 'Fajr ends' },
    { key: 'dhuhr', en: 'Dhuhr', ar: 'الظهر', icon: 'sun', desc: 'Midday' },
    { key: 'asr', en: 'Asr', ar: 'العصر', icon: 'sun-low', desc: 'Afternoon' },
    { key: 'maghrib', en: 'Maghrib', ar: 'المغرب', icon: 'sunset', desc: 'Sunset' },
    { key: 'isha', en: 'Isha', ar: 'العشاء', icon: 'moon', desc: 'Night' }
  ];
  const prayers = names.filter(p => p.key !== 'sunrise');

  const dateFormats = new Map();
  const clockFormats = new Map();
  function dateParts(date, zone) {
    if (!dateFormats.has(zone)) dateFormats.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit'
    }));
    const parts = Object.fromEntries(dateFormats.get(zone).formatToParts(date).map(p => [p.type, p.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  const dayShift = (key, amount) => {
    const [y, m, d] = key.split('-').map(Number);
    const z = new Date(Date.UTC(y, m - 1, d + amount, 12));
    return `${z.getUTCFullYear()}-${String(z.getUTCMonth() + 1).padStart(2, '0')}-${String(z.getUTCDate()).padStart(2, '0')}`;
  };
  const dateAtNoonUTC = key => new Date(`${key}T12:00:00Z`);



  const palettes = {
    forest:'Forest green', ocean:'Ocean blue', midnight:'Midnight navy', sand:'Amber sand', slate:'Cool slate'
  };
  const previousMatchingIcons = { forest:'crescent', ocean:'compass', midnight:'minaret', sand:'mihrab', slate:'mat' };
  const iconDesigns = { crescent:'Crescent', mihrab:'Mihrab', minaret:'Minaret', compass:'Compass', mat:'Prayer mat' };
  const layouts = ['compact', 'timeline', 'horizon'];
  const fastingViews = ['week', 'month'];
  const launchQuery = new URLSearchParams(location.search);
  const iconQuery = launchQuery.get('icon');
  const paletteQuery = launchQuery.get('palette');
  const launchAccent = Object.hasOwn(palettes, paletteQuery) ? paletteQuery :
    Object.hasOwn(palettes, iconQuery) ? iconQuery : defaults.accent;
  const launchIcon = Object.hasOwn(iconDesigns, iconQuery) ? iconQuery : previousMatchingIcons[launchAccent];
  const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const reminderLeads = [15, 20, 25, 30];
  const summerRules = {
    seventh: 'One seventh when missing',
    relative: 'Local relative estimate',
    nearest: 'Last valid day',
    angle: 'Angle fraction when missing',
    tayba: 'Seasonal Tayba reference',
    crossings: 'Crossings only'
  };
  function loadConfig() {
    try {
      const candidate = JSON.parse(localStorage.getItem('salah-config') || '{}');
      const raw = candidate && typeof candidate==='object' && !Array.isArray(candidate) ? candidate : {};
      const existing = Object.keys(raw).length > 0;
      const c = { ...defaults, accent:launchAccent, iconChoice:launchIcon, ...raw };
      // Every existing profile is treated as potentially intentional. Previous versions
      // saved the same fields for a default and an explicit choice; do not overwrite either.
      if(existing && !Object.hasOwn(raw,'activeSource')) c.activeSource='angles';
      if(existing && !Object.hasOwn(raw,'highLatRule')) c.highLatRule='seventh';
      if (!raw.version4) {
        if (raw.soundChoice === 'soft') c.soundChoice = 'adhan';
      }
      if (!raw.version6 && c.soundChoice === 'adhan') c.soundChoice = 'soft';
      if (!raw.audioDefaultV13 && c.soundChoice === 'soft') c.soundChoice = 'adhan-abu-bakr';
      c.audioDefaultV13 = true;
      c.version7 = true; c.version6 = true; c.version5 = true; c.version4 = true;
      if (c.method==='12-12'||c.method==='18-17') {
        [c.fajrAngle,c.ishaAngle]=c.method.split('-').map(Number);
        c.migratedPreset=c.method; c.method='custom';
      }
      if (!['15-13','custom'].includes(c.method)) c.method=defaults.method;
      delete c.ishaPreference;
      if (!['half', 'third', 'half-necessity'].includes(c.ishaLimit)) c.ishaLimit = defaults.ishaLimit;
      delete c.asrShadow;
      delete c.showBuffers;
      delete c.magneticDeclination;
      if (c.activeSource === 'tayba-white') c.activeSource = 'tayba';
      if (!['angles', 'tayba', 'moonsighting','hybrid-red'].includes(c.activeSource)) c.activeSource = existing ? 'angles' : defaults.activeSource;
      if (raw.fajrSoundChoice === 'adhan-fajr-abu-bakr' && c.soundChoice === 'soft') c.soundChoice = 'adhan-fajr-abu-bakr';
      if (c.soundChoice === 'adhan-thabet') c.soundChoice = defaults.soundChoice;
      if (!['soft','bell','custom','off','adhan-abu-bakr','adhan-fajr-abu-bakr','adhan-damascus'].includes(c.soundChoice)) c.soundChoice = 'soft';
      c.soundRepeat = c.soundRepeat === true;
      delete c.fajrSoundChoice;
      c.soundVolume = Number.isFinite(+c.soundVolume) ? Math.max(0, Math.min(100, +c.soundVolume)) : defaults.soundVolume;
      const lead = Number(raw.reminderLead ?? raw.calendarLead);
      c.reminderLead = reminderLeads.includes(lead) ? lead : defaults.reminderLead;
      c.reminderEnabled = c.reminderEnabled !== false;
      c.endReminderEnabled = c.endReminderEnabled !== false;
      delete c.firstThirdReminder;
      delete c.qiblaHaptic;
      c.qiblaSound = c.qiblaSound !== false;
      delete c.qiblaLegacyPulse;
      delete c.qiblaView;
      c.fastingView = fastingViews.includes(c.fastingView) ? c.fastingView : defaults.fastingView;
      delete c.qiblaChime;
      delete c.calendarLead;
      delete c.theme;
      delete c.timeFormat;
      c.language = c.language === 'ar' ? 'ar' : 'en';
      c.layout = layouts.includes(c.layout) ? c.layout : defaults.layout;
      if (c.accent === 'dusk') c.accent = 'midnight';
      c.accent = Object.hasOwn(palettes, c.accent) ? c.accent : defaults.accent;
      if (!Object.hasOwn(iconDesigns, raw.iconChoice)) {
        c.iconChoice = Object.hasOwn(iconDesigns, iconQuery) ? iconQuery : previousMatchingIcons[c.accent];
      }
      delete c.onlineCompare;
      if (!Object.hasOwn(summerRules, c.highLatRule)) c.highLatRule = defaults.highLatRule;
      if (![c.fajrAngle, c.ishaAngle].every(a => Number.isFinite(+a) && +a >= 6 && +a <= 22)) {
        c.fajrAngle = defaults.fajrAngle; c.ishaAngle = defaults.ishaAngle;
      }
      c.useDeviceLocation = c.useDeviceLocation === true;
      c.permissionSetupDone = raw.permissionSetupDone === true &&
        (typeof raw.useDeviceLocation === 'boolean' || raw.autoLocation === true);
      for (const field of ['lat', 'lng', 'location', 'timeZone', 'autoLocation']) delete c[field];
      return c;
    } catch {
      return { ...defaults, accent:launchAccent, iconChoice:launchIcon };
    }
  }

  let cfg = loadConfig();
  const { t:translate, uiLocale, isArabic } = SalahLocale.start(cfg.language);
  SalahLearn.init(isArabic);
  SalahRemembrance.init(translate, isArabic, uiLocale);
  if (native) SalahAndroidUpdates.init(native, isArabic);
  else window.SalahUpdates?.init(translate, null);
  const store = () => {
    try { localStorage.setItem('salah-config', JSON.stringify(cfg)); } catch {}
    if (nativeReady) queueMicrotask(checkPrayerReminders);
  };
  if (Object.hasOwn(palettes, paletteQuery) || Object.hasOwn(palettes, iconQuery) || Object.hasOwn(iconDesigns, iconQuery)) store();
  const anglePair = () => SalahTimetable.angles(cfg);
  const hybridSelected = () => cfg.activeSource==='hybrid-red';
  const providerSelected = () => cfg.activeSource==='moonsighting'||hybridSelected();
  let currentPlace = null;
  const todayKey = () => dateParts(new Date(), currentPlace?.timeZone);

  function fmt(date) {
    if (!currentPlace || !(date instanceof Date) || !Number.isFinite(+date)) return '—';
    const { timeZone } = currentPlace;
    const key = timeZone;
    if (!clockFormats.has(key)) clockFormats.set(key, new Intl.DateTimeFormat(uiLocale, {
      timeZone, hour:'numeric', minute:'2-digit', hourCycle:'h12'
    }));
    return clockFormats.get(key).format(date).replace(/am|pm/ig, value => value.toLowerCase());
  }

  const shortDateKey = key => dateAtNoonUTC(key).toLocaleDateString(uiLocale, {
    timeZone:'UTC', day:'numeric', month:'short'
  });
  const prettyKey = key => dateAtNoonUTC(key).toLocaleDateString(uiLocale, {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const relativeKey = key => key === todayKey() ? 'Today' : key === dayShift(todayKey(), 1) ? 'Tomorrow' :
    dateAtNoonUTC(key).toLocaleDateString(uiLocale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
  const labelledDate = key => {
    const relative = relativeKey(key);
    return relative === 'Today' || relative === 'Tomorrow'
      ? translate(relative) + (isArabic ? '، ' : ', ') + shortDateKey(key) : relative;
  };
  const isBetween = (t, a, b) => a && b && t >= a.getTime() && t < b.getTime();
  let selectedKey = todayKey();
  let browsing = false, dayInfo = null, lastListRefresh = 0;
  let currentHero = null, sunChart = null;
  const canUseLocation = !!native || (window.isSecureContext && !!navigator.geolocation);
  let geoWatch = null, geoRun = 0, locationIssue = '';
  let trackingDenied = false, requestingLaunchMotion = false;
  let scheduledPlace, movementCandidate, lastWebFix = 0;
  const comparisonOpen = () => $('comparisonPanel').open && !$('settingsDialog').hidden;

  // Incident diagnostics are memory-only. Only named counters and fixed categories enter the report.
  const diagnosticStart = Date.now(), diagnosticEvents = [], diagnosticCounts = Object.create(null);
  function diagnosticEvent(name) {
    diagnosticCounts[name] = (diagnosticCounts[name] || 0) + 1;
    const last = diagnosticEvents.at(-1);
    if (last?.event === name && Date.now()-last.at < 5000) { last.count++; return; }
    diagnosticEvents.push({at:Date.now(),event:name,count:1});
    if (diagnosticEvents.length>32) diagnosticEvents.shift();
  }
  const diagScalar=(v)=>typeof v==='boolean'?v:null;
  function timingDiagnosticReport() {
    const now = Date.now(), place=currentPlace, key=selectedKey, zone=place?.timeZone||null;
    const stamp=(v)=>v && Number.isFinite(+v) ? new Date(v).toISOString().slice(0,16)+'Z' : null;
    const age=(v)=>v && Number.isFinite(+v) ? Math.max(0,Math.floor((now-v)/60000)) : null;
    const allowed = (v,list) => list.includes(v)?v:'unknown';
    const src=allowed(cfg.activeSource,['angles','tayba','moonsighting','hybrid-red']);
    const rule=allowed(cfg.highLatRule,['seventh','angle','relative','nearest','tayba','crossings']);
    const [fa,ia]=anglePair().map(n=>Number.isFinite(n)&&n>=6&&n<=22?n:null);
    function savedStatus(k) {
      if(!place || !['moonsighting','hybrid-red'].includes(src))return null;
      const id=cacheId('moonsighting',k,place),v=readCached('moonsighting',k,place);
      return {record:v?(v.savedProviderData?'disk cache':'fetched this session'):'none',
        ageMinutes:age(v?.retrievedAt),refreshPending:pendingOnline.has(id),lastFailureAgeMinutes:age(failedOnline.get(id))};
    }
    const timings=days=>Object.fromEntries(names.map(({key:p})=>[p,stamp(days?.[p])]));
    function reasons(d,k) {
      if(!d?.valid)return {fajr:'location or calculation unavailable',isha:'location or calculation unavailable'};
      const m={};for(const key of ['fajr','isha']){
        if (!d[key]) { m[key]=d.ishaOverlapsFajr&&key==='isha'?'overlaps following Fajr':d[key+'Reason']||'missing'; continue; }
        if (src==='moonsighting'&&!d.sourceFallback) {m[key]='AlAdhan seasonal red preset';continue;}
        if(src==='hybrid-red'){
          m[key]=key==='fajr'?'Tayba: '+(d.taybaNotes?.fajr||'seasonal'):(d.redMode==='provider'?'AlAdhan seasonal red preset':'Local seasonal red approximation');continue;
        }
        if(src==='tayba'){m[key]='Tayba: '+(d.taybaNotes?.[key]||'seasonal');continue;}
        m[key]=(d.sourceFallback?'provider row unavailable; local: ':'')+(d[key+'Fallback']?'selected crossing unavailable; '+rule:'angle crossing');
      }return m;
    }
    function day(k) {
      if(!place)return null;
      const d=getActiveDay(k,place), local=localDay(k,'angles',cfg.highLatRule,place);
      const alternate=['moonsighting','hybrid-red'].includes(src)?readCached('moonsighting',k,place):null;
      return {date:k,valid:!!d?.valid,used:reasons(d,k),displayedUTC:timings(d),localAnglesUTC:{fajr:stamp(local.fajr),isha:stamp(local.isha)},
        providerFajrUTC:stamp(alternate?.fajr),providerIshaUTC:stamp(alternate?.isha),provider:savedStatus(k),
        nextFajrUTC:stamp(d.nextFajr),nightMidpointUTC:stamp(d.midnight),selectedEndUTC:stamp(ishaDeadline(d)),
        ishaWindow:!d.isha?'missing Isha estimate':!ishaDeadline(d)?'following Fajr unavailable':(ishaHasWindow(d)?'open before end':'start not before end'),
        alertsWaitingForProvider:src==='moonsighting'&&!!d.sourceFallback&&!canUseFallback(k,place)};
    }
    const nativeBools=['notifications','exact','prayerAlerts','reminderAlerts','ishaAlerts','backgroundRestricted','alarmVolumeOn','waitingProvider'];
    return {report:'Salah diagnostic',schema:1,build:{version:window.SalahBuild?.versionName||'unknown',code:window.SalahBuild?.versionCode||null,revision:'timing-labels-web-1'},
      recordedUTC:stamp(now),screenDate:key,localTimeZone:zone,platform:native?'Android':isIOS?'iOS web':'web',
      connectivity:navigator.onLine?'browser online flag':'offline',location:place?'available, coordinates omitted':trackingDenied?'denied':movementCandidate?'checking move':'unavailable',
      configuration:{source:src,fajrAngle:fa,ishaAngle:ia,missingAngleRule:rule,ishaEnd:allowed(cfg.ishaLimit,['half','third','half-necessity']),
        reminders:!!cfg.reminderEnabled,leadMinutes:cfg.reminderEnabled?cfg.reminderLead:null},
      days:[day(key),day(dayShift(key,1))].filter(Boolean),alerts:native?{bridge:!!nativeReady,ready:!!nativeStatus,
      ...Object.fromEntries(nativeBools.map(k=>[k,diagScalar(nativeStatus?.[k])])),fullScreen:diagScalar(nativeStatus?.wake?.fullScreen),
      scheduledThrough:/^\d{4}-\d{2}-\d{2}$/.test(nativeStatus?.through||'')?nativeStatus.through:null,
      lastTestRan:diagScalar(nativeStatus?.lastTestRan)}:{webPermission:notificationPermission(),scriptableSelected:!!cfg.iosUseScriptable,systemDelivery:'not observable from website'},
      sessionMinutes:age(diagnosticStart),counts:{...diagnosticCounts},recent:diagnosticEvents.map(e=>({ageSeconds:Math.max(0,Math.floor((now-e.at)/1000)),event:e.event,count:e.count}))};
  }
  function diagnosticUI() {
    const section=$('timingDiagnosticPanel'); if (!section) return;
    const ar=cfg.language==='ar';
    $('timingDiagnosticTitle').textContent=ar?'تشخيص المواقيت والتنبيهات':'Prayer time and alert diagnostics';
    $('timingDiagnosticHint').textContent=ar?'راجع التقرير ثم انسخه وأرسله إن أردت. يظهر التوقيت وإعدادات الصلاة، ولا تظهر إحداثياتك.':'Review the report, then copy it if you want to share it. It includes times and settings, not your GPS coordinates.';
    $('timingDiagnosticCopy').textContent=ar?'نسخ التشخيص':'Copy diagnostics';
    const field=$('timingDiagnosticText'); field.setAttribute('aria-label',ar?'تقرير التشخيص':'Diagnostic report');
    if(section.open) field.value=JSON.stringify(timingDiagnosticReport(),null,2);
  }
  function initTimingDiagnosticUI(){
    const section=$('timingDiagnosticPanel'); if (!section) return;
    diagnosticUI();
    section.addEventListener('toggle',()=>{diagnosticUI();$('timingDiagnosticStatus').textContent='';});
    $('timingDiagnosticCopy').addEventListener('click',async()=>{
      const ar=cfg.language==='ar', field=$('timingDiagnosticText');
      try { await navigator.clipboard.writeText(field.value);$('timingDiagnosticStatus').textContent=ar?'تم النسخ':'Copied'; }
      catch {field.focus();field.select();let copied=false;try{copied=document.execCommand('copy');}catch{}
        $('timingDiagnosticStatus').textContent=copied?(ar?'تم النسخ':'Copied'):(ar?'انسخ التقرير المحدد.':'Copy the selected report.');}
    });
  }

  function note(message) {
    $('notice').textContent = message;
    $('notice').classList.toggle('hidden', !message);
  }


  const methods = [
    { id:'angles', title:'Your angles', sub:'Local calculation' },
    { id:'tayba', title:'Tayba', sub:'Seasonal model' },
    { id:'moonsighting', title:'AlAdhan', sub:'Moonsighting' },
    { id:'hybrid-red', title:'Tayba Fajr + red Isha', sub:'Recommended · seasonal' }
  ];
  const providerPrefix = 'salah-v4-provider:';
  const cacheId = (kind, key, place = currentPlace) => place ? [
    providerPrefix + kind, key, place.lat, place.lng, place.timeZone, '1'
  ].join(':') : null;
  const pendingOnline = new Set(), failedOnline = new Map(), onlineMem = new Map();
  const DAY_MS = 86400000;
  const validFor = 7 * DAY_MS;
  function readCached(kind, key, place = currentPlace) {
    const id = cacheId(kind, key, place);
    if (!id) return null;
    if (onlineMem.has(id)) return onlineMem.get(id);
    try {
      const saved = JSON.parse(localStorage.getItem(id));
      if (!saved?.raw || !Number.isFinite(saved.at)) return null;
      const day = SalahProviders.decode(kind, key, place.timeZone, saved.raw, place);
      day.retrievedAt = saved.at;
      day.savedProviderData = true;
      onlineMem.set(id, day);
      return day;
    } catch {
      return null;
    }
  }
  function pruneProviderCache() {
    const applicable = [];
    for (let i = 0; i < localStorage.length; i++) {
      const id = localStorage.key(i);
      if (id?.startsWith(providerPrefix)) {
        let at = 0;
        try { at = Number(JSON.parse(localStorage.getItem(id))?.at) || 0; } catch {}
        applicable.push([id, at]);
      } else if (id?.startsWith('salah-v3-provider:')) applicable.push([id, 0]);
    }
    applicable.sort((a, b) => b[1] - a[1]);
    applicable.forEach(([id, at], index) => {
      if (index < 120 && at) return;
      localStorage.removeItem(id);
      onlineMem.delete(id);
    });
  }
  async function fetchOnline(kind, key, force = false) {
    const place = currentPlace;
    if (!place) return;
    const { lat, lng, timeZone } = place;
    const id = cacheId(kind, key, place);
    if (pendingOnline.has(id)) return;
    const saved = readCached(kind, key);
    if (!force && (Date.now() - saved?.retrievedAt < validFor ||
        Date.now() - failedOnline.get(id) < 120000)) return;
    diagnosticEvent('provider-request');
    pendingOnline.add(id);
    failedOnline.delete(id);
    if (key === selectedKey && comparisonOpen()) renderComparison();
    try {
      const url = SalahProviders.buildUrl(kind, key, lat, lng, timeZone);
      const raw = await fetchJson(url);
      const day = SalahProviders.decode(kind, key, timeZone, raw, { lat, lng });
      day.retrievedAt = Date.now();
      day.savedProviderData = false;
      if (onlineMem.size >= 150) onlineMem.delete(onlineMem.keys().next().value);
      onlineMem.set(id, day);
      try {
        localStorage.setItem(id, JSON.stringify({ at: day.retrievedAt, raw }));
        pruneProviderCache();
      } catch {}
    } catch {
      if (failedOnline.size >= 120) failedOnline.delete(failedOnline.keys().next().value);
      failedOnline.set(id, Date.now());
    } finally {
      diagnosticEvent(failedOnline.has(id)?'provider-failed':'provider-received');
      pendingOnline.delete(id);
      if (id === cacheId(kind, key) && [dayShift(selectedKey, -1), selectedKey, dayShift(selectedKey, 1),
          todayKey(), dayShift(todayKey(), -1), dayShift(todayKey(), 1), fastingKey].includes(key)) render();
      if (native && id === cacheId(kind, key, scheduledPlace) && providerSelected()) checkPrayerReminders();
    }
  }
  function loadComparison(force = false) {
    if (!currentPlace || !navigator.onLine) return;
    if (!providerSelected()) {
      if (force) void fetchOnline('moonsighting', selectedKey, true);
      return;
    }
    const today = todayKey();
    const requested = new Set([selectedKey, dayShift(selectedKey, 1), today, dayShift(today, -1), dayShift(today, 1)]);
    if (native) requested.add(dayShift(today, 2)); // Following Fajr for the second scheduled night.
    requested.forEach(key => { void fetchOnline('moonsighting', key, force && (key === selectedKey || key === dayShift(selectedKey, 1))); });
  }

  const localDays = new Map();
  function localDay(key, source = 'angles', rule = cfg.highLatRule, place = currentPlace) {
    if (!place) return { valid:false, reason:'Waiting for your location' };
    const [fa, ia] = anglePair();
    const id = [source, key, place.lat, place.lng, fa, ia, rule].join(':');
    if (localDays.has(id)) return localDays.get(id);
    const day = SalahTimetable.localDay(key, { ...cfg, ...place }, source, rule);
    if (localDays.size >= 540) localDays.delete(localDays.keys().next().value);
    localDays.set(id, day);
    return day;
  }

  function getHybridDay(key,place=currentPlace) {
    const local=localDay(key,'hybrid-red',cfg.highLatRule,place);
    if(!local.valid||!place)return local;
    const today=readCached('moonsighting',key,place);
    if(!today)return local;
    const d=SalahProviders.hybridRedDay(key,place.lat,place.lng,today);
    return {...d,savedProviderData:today.savedProviderData||!navigator.onLine||Date.now()-today.retrievedAt>3600000};
  }
  function getActiveDay(key, place = currentPlace) {
    if(hybridSelected())return getHybridDay(key,place);
    const local = localDay(key, cfg.activeSource === 'tayba' ? 'tayba' : 'angles', cfg.highLatRule, place);
    if (cfg.activeSource !== 'moonsighting' || !local.valid) return local;
    const today = readCached(cfg.activeSource, key, place);
    const nextKey = dayShift(key, 1);
    const nextOnline = readCached(cfg.activeSource, nextKey, place);
    if (!today && !nextOnline) return { ...local, sourceFallback:true };
    const nextLocal = localDay(nextKey, 'angles', cfg.highLatRule, place);
    const next = nextOnline && nextLocal.valid ? SalahTimetable.aladhanDay(nextLocal, nextOnline, null) :
      canUseFallback(nextKey, place) && nextLocal.valid ? { ...nextLocal, providerEstimate:true } : null;
    // Resolve both dates independently; a single missing reply must not erase a
    // usable Isha deadline or silently substitute the wrong following dawn.
    if (!today) return { ...SalahSolar.withNight(local, next), sourceFallback:true };
    return {
      ...SalahTimetable.aladhanDay(local, today, next),
      savedProviderData:today.savedProviderData || !navigator.onLine || Date.now() - today.retrievedAt > 3600000
    };
  }
  const { isEstimated } = SalahTimetable;

  function renderComparison() {
    const id = cacheId('moonsighting', selectedKey);
    const provider = readCached('moonsighting', selectedKey);
    const cols = [
      { id:'angles', title:'Your ' + anglePair().join('° / ') + '°', desc:summerRules[cfg.highLatRule], day:localDay(selectedKey) },
      { id:'tayba', title:'Tayba', desc:'Seasonal model', day:localDay(selectedKey, 'tayba') },
      { id:'moonsighting', title:'AlAdhan', desc:'Moonsighting red preset', day:provider },
      { id:'hybrid-red', title:'Tayba Fajr + red Isha', desc:translate('Red twilight by season'), day:getHybridDay(selectedKey) }
    ];
    const picker = $('sourcePicker');
    $('recommendedTimingNotice').hidden=cfg.activeSource==='hybrid-red';
    if (!picker.children.length) {
      picker.innerHTML = methods.map(m => `<button type="button" data-source="${m.id}" class="source-choice"><span class="source-radio" aria-hidden="true"></span><span class="source-detail"><strong>${translate(m.title)}</strong><small>${translate(m.sub)}</small></span></button>`).join('');
    }
    for (const button of picker.children) {
      const active = cfg.activeSource === button.dataset.source;
      button.classList.toggle('chosen', active);
      button.setAttribute('aria-pressed', active);
      button.querySelector('.source-radio').textContent = active ? '✓' : '';
    }
    $('compareDate').textContent = prettyKey(selectedKey);
    $('comparisonHead').innerHTML = '<tr><th scope="col">Prayer</th>' + cols.map(c =>
      `<th scope="col" class="${c.id === cfg.activeSource ? 'selected-col' : ''}">${c.title}<small>${c.desc}</small></th>`).join('') + '</tr>';
    const active = getActiveDay(selectedKey);
    $('comparisonBody').innerHTML = names.map(n => `<tr><th scope="row">${n.en}</th>` + cols.map(c => {
      const time = c.day?.valid ? c.day[n.key] : null;
      const reference = active?.valid ? active[n.key] : null;
      const delta = time && reference ? Math.round((time - reference) / 60000) : null;
      const diff = delta === null ? '' : delta === 0 ? translate('same time') : translate('{number} min', { number:(delta > 0 ? '+' : '') + delta });
      const hint = time && isEstimated(c.day, n.key) ? ' · ' + translate('Estimate') : '';
      const nextDay = time && dateParts(time, currentPlace.timeZone) !== selectedKey ? ' (' + (isArabic ? 'اليوم التالي' : '+1 day') + ')' : '';
      const status = c.id === 'moonsighting' ?
        !currentPlace ? '—' : pendingOnline.has(id) ? 'Loading…' : failedOnline.has(id) || !navigator.onLine ? 'Unavailable' : 'Load online' : '—';
      return `<td class="${c.id === cfg.activeSource ? 'selected-col' : ''}">${time ?
        `<span class="time-small">${fmt(time)}</span><span class="difference ${delta > 0 ? 'late' : delta < 0 ? 'early' : ''}">${diff}${hint}${nextDay}</span>` :
        `<span class="unknown">${status}</span>`}</td>`;
    }).join('') + '</tr>').join('');
    const messages = [];
    if (!currentPlace) messages.push('Use your location to compare prayer times.');
    if (active.sourceFallback) messages.push('Using local times while AlAdhan is unavailable.');
    if (cols[1].day.ishaReason) messages.push(cols[1].day.ishaReason);
    if (pendingOnline.has(id)) messages.push('Loading AlAdhan times…');
    else if (failedOnline.has(id)) messages.push('AlAdhan could not be reached.');
    $('comparisonStatus').textContent = messages.map(message => translate(message)).join(' ');
    $('summerCompare').hidden=cfg.highLatRule==='tayba';
    if ($('summerCompare').open && !$('summerCompare').hidden) renderSummerComparison();
  }
  function renderSummerComparison() {
    const mark = (t, kind) => {
      const time = t[kind];
      if (!time) return '—';
      const nextDay = dateParts(time, currentPlace.timeZone) !== selectedKey ? ' (' + (isArabic ? 'اليوم التالي' : '+1 day') + ')' : '';
      const estimated = kind === 'midnight' ? t.nightEstimated : isEstimated(t, kind);
      return fmt(time) + nextDay + (estimated ? ' · ' + translate('Estimate') : '');
    };
    const rules=cfg.highLatRule==='tayba'?['tayba']:[cfg.highLatRule,'tayba'];
    $('summerCompareBody').innerHTML = rules.map(id=>[id,summerRules[id]]).map(([id, label]) => {
      const t = localDay(selectedKey, 'angles', id);
      return `<tr><th scope="row">${label}</th><td>${mark(t, 'fajr')}</td><td>${mark(t, 'isha')}</td><td>${mark(t, 'midnight')}</td></tr>`;
    }).join('');
  }

  function renderDate() {
    $('dateLabel').textContent = relativeKey(selectedKey);
    $('dateSubLabel').textContent = shortDateKey(selectedKey);
    $('nativeDate').value = selectedKey;
    renderLocationState();
  }
  function renderLocationState() {
    const finding = !currentPlace && geoWatch !== null && !locationIssue;
    const message = locationIssue || (finding ? 'Finding your location…' :
      canUseLocation ? 'Allow location access to see your prayer times and Qibla.' :
        'Open Salah over HTTPS on a device with location access.');
    $('locationLabel').textContent = displayLocation(currentPlace) || translate('Location needed');
    $('locationDetails').hidden = !currentPlace;
    placeDateControls();
    $('timezoneLabel').textContent = currentPlace ? (currentPlace.timeZone === 'Europe/Dublin' ? 'Ireland time' : 'UK time') : '';
    $('locationPrompt').hidden = !!currentPlace;
    $('liveLocationStatus').textContent = message;
    $('prayerDashboard').hidden = !currentPlace;
    $('qiblaView').hidden = !currentPlace;
    $('qiblaLocationPrompt').hidden = !!currentPlace;
    $('qiblaGPSStatus').textContent = message;
    $('gpsStatus').textContent = currentPlace ? translate('Following {place}', { place:displayLocation(currentPlace) }) : message;
    $('setGPS').textContent = currentPlace ? 'Refresh location' : 'Use my location';
    $('refreshSources').disabled = !currentPlace;
    for (const button of document.querySelectorAll('[data-find-location]')) button.disabled = finding || !canUseLocation;
  }
  let lastHijriKey;
  function hijriDayKey(key, day, now) {
    const sunset = day?.trueSunset || day?.maghrib;
    return key === todayKey() && sunset && now >= +sunset ? dayShift(key, 1) : key;
  }
  function renderHijriDate(now = Date.now()) {
    const key = hijriDayKey(selectedKey, dayInfo, now);
    if (lastHijriKey === key) return;
    lastHijriKey = key;
    const label = SalahHijri.label(key, cfg.language);
    $('hijriDate').textContent = label ? label + ' · ' + translate('est.') : '';
    $('hijriDate').hidden = !label;
  }
  function getDay(key) { return getActiveDay(key); }

  const ishaDeadline = day => SalahTimetable.ishaDeadline(day, cfg.ishaLimit);
  const ishaHasWindow = day => SalahTimetable.ishaHasWindow(day, cfg.ishaLimit);
  const hasPreferredIsha = day => cfg.ishaLimit !== 'third' && ishaHasWindow(day) && day.isha < day.firstThird;
  function renderNotice(day) {
    const msgs = [];
    if (day.sourceFallback) msgs.push('AlAdhan is unavailable for this date. The timetable shows your local angle calculation.');
    if (day.providerEstimate) msgs.push('AlAdhan supplies Fajr and Isha. Daylight times use the local Sun calculation.');
    if(day.hybridRed){
      if(day.fajrFallback)msgs.push('Fajr uses the seasonal interval before sunrise.');
    }
    if (day.fajrReason) msgs.push(day.fajrReason);
    if (day.ishaReason) msgs.push(day.ishaReason);
    if (!day.hybridRed && (isEstimated(day, 'fajr') || isEstimated(day, 'isha'))) {
      if (day.taybaNotes) {
        const descriptions = ['fajr', 'isha'].filter(k => isEstimated(day, k))
          .map(k => (k === 'fajr' ? 'Fajr' : 'Isha') + ' uses Tayba’s ' + day.taybaNotes[k].toLowerCase());
        msgs.push(...descriptions.map(description => description + '.'));
      } else if (!day.providerEstimate) {
        const [fa, ia] = anglePair();
        const missing = [isEstimated(day, 'fajr') ? fa + '° Fajr' : '', isEstimated(day, 'isha') ? ia + '° Isha' : ''].filter(Boolean);
        msgs.push('The model finds no ' + missing.join(' or ') + ' crossing. Estimate from ' + summerRules[day.highLatRule] + '.');
      }
    }
    if (day.fajrFallback) msgs.push('This Fajr estimate also affects the calculated start of fasting. True dawn is the light spreading along the eastern horizon.');
    if (day.isha && !ishaHasWindow(day)) {
      msgs.push(ishaDeadline(day)?'Isha starts after your selected end time.':'Isha cannot be confirmed without the following day’s Fajr.');
      msgs.push('No Isha alert is scheduled. Consult a locally adopted scholarly estimate; the app has not shifted the time.');
    }
    if(!day.isha){msgs.push('A separate Isha time is unavailable. Check a locally adopted scholarly estimate.');msgs.push('No Isha alert is scheduled.');}
    if (!day.nextFajr) msgs.push('Night markers need the following day’s Fajr.');
    else if (day.nightEstimated) msgs.push('The night markers use an estimated next Fajr.');
    note(msgs.map(message => translate(message)).join(' '));
  }

  const svgIcon = (kind) => {
    const paths = {
      'sun-horizon':'<path d="M3 18h18M6 21h12M12 4v3M5 10l2 2M19 10l-2 2M7 18a5 5 0 0 1 10 0"/>',
      sunrise:'<path d="M3 18h18M5 21h14M12 4v7M9 8l3-3 3 3M7 18a5 5 0 0 1 10 0"/>',
      sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2 12h2M20 12h2M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5"/>',
      'sun-low':'<path d="M3 19h18M6 22h12M12 3v3M5 10l2 2M19 10l-2 2M6 19a6 6 0 0 1 12 0"/>',
      sunset:'<path d="M3 18h18M5 21h14M12 4v7M9 8l3 3 3-3M7 18a5 5 0 0 1 10 0"/>',
      moon:'<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"/>',
      alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 17h.01"/>',
      clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
      third:'<circle cx="12" cy="12" r="9"/><path d="M12 3v9l7.8 4.5"/>',
      half:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>'
    };
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]||paths.clock}</svg>`;
  };

  function restrictionStatus(t, instant) {
    if (!t?.valid) return { level:'neutral', label:'Prayer times' };
    if (isBetween(instant, t.fajr, t.sunrise)) return { level:'preferred', label:'Fajr time', desc:'Until ' + fmt(t.sunrise) };
    if (t.fajr && t.fajr < t.sunrise && isBetween(instant,t.sunrise,t.dhuhr)) return {level:'calm',label:'Fajr time ended',desc:'Next: Dhuhr'};
    if (isBetween(instant, t.dhuhr, t.asr)) return { level:'preferred', label:'Dhuhr time', desc:'Until ' + fmt(t.asr) };
    if (isBetween(instant, t.asr, t.trueSunset || t.maghrib)) return { level:'preferred', label:'Asr time', desc:'Pray before the Sun yellows' };
    if (isBetween(instant, t.maghrib, t.isha) || (!t.isha && instant >= t.maghrib && (!t.nextFajr || instant < t.nextFajr)))
      return { level:'preferred', label:t.isha ? 'Maghrib time' : 'After sunset', desc:t.isha ? 'Until ' + fmt(t.isha) : 'Isha time unavailable' };
    const deadline = ishaDeadline(t);
    if (ishaHasWindow(t) && isBetween(instant, t.isha, deadline)) {
      const preferred = hasPreferredIsha(t) && instant >= t.firstThird;
      return { level:'calm', label:preferred ? 'Preferred time for Isha' : 'Isha time', desc:'Until ' + fmt(deadline) };
    }
    if (t.isha && !t.ishaOverlapsFajr && t.isha <= instant && isBetween(instant, t.midnight, t.nextFajr) && cfg.ishaLimit === 'half-necessity')
      return { level:'caution', label:'Isha · necessity period', desc:'Until ' + fmt(t.nextFajr) };
    if (t.isha && !t.ishaOverlapsFajr && t.isha < t.midnight && isBetween(instant,t.midnight,t.nextFajr))
      return {level:'calm',label:'Isha’s regular time ended',desc:'Next: Fajr'};
    if (cfg.ishaLimit==='third' && t.isha && t.isha < t.midnight && instant>=t.isha && isBetween(instant,t.firstThird,t.midnight))
      return {level:'calm',label:'Your selected Isha window ended',desc:'Next: Fajr'};
    if (instant >= t.maghrib || (t.nextFajr && instant < t.fajr))
      return { level:'calm', label:'Night', desc:t.isha && !t.nextFajr && instant >= t.isha ? 'Isha end time unavailable' : '' };
    if (t.fajr && instant < t.fajr) return { level:'calm', label:'Before Fajr' };
    return { level:'calm', label:'Between prayers' };
  }

  function renderPrayerList(t) {
    const now = Date.now(), current = selectedKey === todayKey();
    lastListRefresh = now;
    let currentPrayer = null;
    if (current) {
      const ranges = [['fajr', t.sunrise], ['dhuhr', t.asr], ['asr', t.maghrib], ['maghrib', t.isha], ['isha', ishaDeadline(t)]];
      currentPrayer = ranges.find(([key, end]) => isBetween(now, t[key], end) && (key !== 'isha' || ishaHasWindow(t)))?.[0];
    }
    const events = names.map(n => ({
      at:t[n.key], title:n.en, desc:n.key === 'asr' ? 'One length added to the noon shadow' :
        n.key === 'isha' && t.isha && !ishaHasWindow(t) ? 'After your selected end time' : n.desc,
      kind:'prayer', name:n, estimated:isEstimated(t, n.key)
    }));
    const selectedThird = cfg.ishaLimit === 'third';
    const preferredNow = currentPrayer === 'isha' && hasPreferredIsha(t) && now >= t.firstThird;
    const thirdDetail = selectedThird ? 'Isha end time' :
      t.isha && t.isha >= t.firstThird ? 'Isha has yet to begin at this time' :
      hasPreferredIsha(t) ? 'Preferred time for Isha begins' : '';
    const halfTitle = selectedThird ? 'Halfway through the night' : 'Isha end time';
    const thirds = { at:t.firstThird, title:'First third', desc:thirdDetail,
      kind:'night', icon:'third', estimated:t.nightEstimated };
    const half = { at:t.midnight, title:halfTitle, desc:'Half of the night', kind:'night', icon:'half', estimated:t.nightEstimated };

    const limits = SalahSolar.daylightRestrictions(dateAtNoonUTC(selectedKey), currentPlace.lat, currentPlace.lng).map(range => ({
      at:range.start, end:range.end, title:'Forbidden',
      kind:'avoid', icon:'alert', desc:'Avoid optional prayers for about ' +
        Math.max(5, 5 * Math.round((range.end - range.start) / 300000)) + ' minutes'
    }));
    const sorted = [...events, ...limits, thirds, half].filter(e => e.at instanceof Date && Number.isFinite(+e.at))
      .sort((a,b) => a.at - b.at);

    const currentIndex = current ? sorted.reduce((index,e,i) => e.at <= now ? i : index, -1) : -1;
    const nextIndex = current ? sorted.findIndex(e => e.at > now && e.name?.key !== 'sunrise' &&
      (e.name?.key !== 'isha' || ishaHasWindow(t))) : -1;
    const nextPrayerIndex = current && currentHero
      ? sorted.findIndex(e => e.name?.key === currentHero.prayer && +e.at === +currentHero.at) : -1;
    const list = $('prayerList');
    list.innerHTML = sorted.map((e,i) => {
      const phase = current ? (i === currentIndex ? (e.kind === 'prayer' ? 'is-now' : 'is-current-marker') :
        i === nextIndex ? 'is-next' : i < currentIndex ? 'is-past' : 'is-future') : '';
      const activeRange = current && isBetween(now, e.at, e.end);
      const isCurrent = activeRange || (preferredNow ? e === thirds : e.name && e.name.key === currentPrayer);
      const upcomingPrayer = i === nextPrayerIndex;
      const dimmed = current && !isCurrent && !activeRange && (e.end || e.at) <= now;
      const extra = e.end ? `<span class="range-label">to ${fmt(e.end)}</span>` : '';
      const eventDate = dateParts(e.at, currentPlace.timeZone);
      const showDate = e.kind === 'night' || eventDate !== selectedKey;
      const following = showDate ? '<span class="next-day">' + labelledDate(eventDate) + '</span>' : '';
      const label = isCurrent ? '<span class="phase-pill current-pill">CURRENT</span>' :
        i === nextIndex ? '<span class="phase-pill next-pill">NEXT</span>' :
        upcomingPrayer ? '<span class="phase-pill next-pill">NEXT PRAYER</span>' : '';
      return `<div class="time-row ${e.kind === 'prayer' ? 'prayer-entry' : e.kind === 'night' ? 'night-summary' : 'avoid-entry'} ${phase}${dimmed ? ' is-elapsed' : ''} ${isCurrent ? 'current-prayer' : ''} ${upcomingPrayer ? 'next-prayer' : ''} ${activeRange ? 'within-range' : ''}" data-event="${e.name?.key || e.kind}" data-event-time="${e.at.getTime()}">
        <span class="time-icon">${svgIcon(e.name?.icon || e.icon)}</span>
        <div class="time-text"><div class="time-name">${e.title}${e.estimated ? '<span class="estimate-dot">Estimate</span>' : ''}${label}</div><div class="time-desc">${e.desc}</div></div>
        <div class="time-data"><time class="time-value" datetime="${e.at.toISOString()}">${fmt(e.at)}</time>${extra}${following}</div>
      </div>`;
    }).join('');
    for (const [name, position] of [[names[0], 'afterbegin'], [names.at(-1), 'beforeend']]) {
      if (t[name.key]) continue;
      list.insertAdjacentHTML(position, `<div class="time-row prayer-entry" data-event="${name.key}"><span class="time-icon">${svgIcon(name.icon)}</span>
        <div class="time-text"><div class="time-name">${name.en}</div><div class="time-desc">Time unavailable</div></div>
        <div class="time-data">—</div></div>`);
    }
    placePrayerRail(list, current ? now : null);
  }
  function placePrayerRail(list, now) {
    if (cfg.layout !== 'timeline' || !list.offsetHeight) return;
    const rows = [...list.querySelectorAll('.prayer-entry')];
    if (!rows.length) return;
    const middle = row => row.offsetTop + row.offsetHeight / 2;
    const first = middle(rows[0]);
    const last = middle(rows.at(-1));
    const dated = rows.filter(row => row.dataset.eventTime).map(row => ({ y:middle(row), time:Number(row.dataset.eventTime) }));
    let progress = first;
    if (now !== null && dated.length) {
      const next = dated.findIndex(event => event.time > now);
      if (next === -1) progress = dated.at(-1).y;
      if (next > 0) {
        const start = dated[next - 1], end = dated[next];
        progress = start.y + (end.y - start.y) * (now - start.time) / (end.time - start.time);
      }
    }
    list.style.setProperty('--rail-top', first + 'px');
    list.style.setProperty('--rail-height', last - first + 'px');
    list.style.setProperty('--rail-progress', progress - first + 'px');
  }
  window.addEventListener('resize', () => placePrayerRail($('prayerList'), selectedKey === todayKey() ? Date.now() : null));
  function drawSunChart(day) {
    const chart = $('sunChart');
    chart.hidden = cfg.layout !== 'horizon' || !day?.valid;
    if (chart.hidden) { sunChart = null; return; }
    const { lat, lng, timeZone } = currentPlace;
    const start = +SalahProviders.localToUtc(selectedKey, 0, 0, timeZone);
    const localEnd = +SalahProviders.localToUtc(dayShift(selectedKey, 1), 0, 0, timeZone);
    const end = Math.max(localEnd, day.isha ? +day.isha + 600000 : localEnd);
    const id = [start, end, lat, lng, ...names.map(({key}) => +day[key])].join(':');
    if (sunChart?.id === id) return;
    const altitude = ms => SalahSolar.altitudeAt(ms, lat, lng);
    const samples = Array.from({length:73}, (_, i) => altitude(start + (end - start) * i / 72));
    const low = Math.min(-15, ...samples), high = Math.max(7, ...samples);
    const x = time => 6 + 348 * (time - start) / (end - start);
    const y = angle => 104 - 94 * (angle - low) / (high - low);
    const path = samples.map((angle, i) => (i ? 'L' : 'M') + (6 + 348 * i / 72).toFixed(1) + ' ' + y(angle).toFixed(1)).join(' ');
    $('sunAreaPath').setAttribute('d', path + ' L354 111 H6Z');
    $('sunRoute').setAttribute('d', path);
    $('sunRouteLive').setAttribute('d', path);
    $('sunHorizon').setAttribute('d', 'M6 ' + y(0).toFixed(1) + ' H354');
    $('sunChartDots').innerHTML = names.filter(({key}) => day[key]).map(({key, en}) => {
      const time = +day[key];
      return `<circle class="sun-chart-dot" cx="${x(time).toFixed(1)}" cy="${y(altitude(time)).toFixed(1)}" r="3.5"><title>${en}</title></circle>`;
    }).join('');
    sunChart = { id, altitude, x, y, start, end };
    updateSunChart(Date.now());
  }
  function updateSunChart(now) {
    if (!sunChart) return;
    const { altitude, x, y, start, end } = sunChart;
    const live = selectedKey === todayKey() && now >= start && now <= end;
    $('sunProgressFill').setAttribute('width', live ? x(now).toFixed(1) : '0');
    const elevation = live ? altitude(now) : null;
    for (const id of ['sunPosition', 'sunPositionHalo']) {
      const marker = $(id);
      marker.style.display = live ? '' : 'none';
      if (live) {
        marker.setAttribute('cx', x(now).toFixed(1));
        marker.setAttribute('cy', y(elevation).toFixed(1));
      }
    }
    $('sunAltitudeLabel').textContent = live ? Math.round(elevation) + '° now' : '';
  }
  function updateCountdown(now = Date.now()) {
    if (!currentHero) return;
    const remaining = Math.max(0, Math.ceil((currentHero.at - now) / 1000));
    const hour = Math.floor(remaining / 3600);
    const minute = Math.floor(remaining % 3600 / 60);
    const second = remaining % 60;
    const timer = hour + ':' + String(minute).padStart(2, '0') + ':' + String(second).padStart(2, '0');
    $('countdown').classList.add('is-counting');
    $('countdown').textContent = translate('In {timer}', { timer }) + currentHero.estimated;
  }
  function setHero(event, now, otherDate = false) {
    currentHero = null;
    $('countdown').classList.remove('is-counting');
    $('horizonPrayerLabel').textContent = otherDate ? 'First listed prayer' : 'Next prayer';
    $('nextPrayerName').textContent = event?.en || 'Unavailable';
    $('nextPrayerArabic').textContent = event?.ar || '';
    $('nextPrayerArabic').hidden = isArabic || !event?.ar;
    $('nextPrayerTime').textContent = fmt(event?.at);
    $('nextPrayerDate').hidden = !event;
    $('nextPrayerDate').textContent = event ? labelledDate(dateParts(event.at, currentPlace.timeZone)) : '';
    if (!event) { $('countdown').textContent = 'No upcoming time available'; return; }
    const estimated = event.estimated ? ' · ' + translate('estimate') : '';
    if (otherDate) { $('countdown').textContent = translate('First listed prayer') + estimated; return; }
    currentHero = { at:event.at, prayer:event.key, estimated };
    updateCountdown(+now);
  }
  function prayerEvent(day, prayer) {
    if (!day?.valid || !day[prayer.key] || (prayer.key === 'isha' && !ishaHasWindow(day))) return null;
    return { ...prayer, at:day[prayer.key], estimated:isEstimated(day, prayer.key) };
  }
  function activeNightForNow(t, instant) {
    if (!t?.valid || instant >= (t.fajr || t.sunrise)) return t;
    const previous = getDay(dayShift(selectedKey, -1));
    return previous?.valid && previous.maghrib <= instant && previous.nextFajr > instant
      ? previous : null;
  }
  function renderHero(t) {
    $('heroHeading').textContent = t.fajr && ishaHasWindow(t) ? 'NEXT PRAYER' : 'NEXT TIMETABLED PRAYER';

    const now = new Date();
    if (selectedKey !== todayKey()) {
      setHero(prayers.map(p => prayerEvent(t, p)).find(Boolean), now, true);
      updateHeroStatus(null, now);
      return;
    }
    const previous = activeNightForNow(t, now);
    const upcoming = prayers.map(p => prayerEvent(t, p)).filter(e => e && e.at > now);
    if (previous && previous !== t) {
      const late = prayerEvent(previous, prayers.at(-1));
      if (late?.at > now) upcoming.unshift(late);
    }
    if (!upcoming.length) {
      const nextKey = dayShift(selectedKey, 1), next = getDay(nextKey);
      if (!next.sourceFallback || canUseFallback(nextKey, currentPlace)) {
        const first = prayers.map(p => prayerEvent(next, p)).find(event => event && event.at > now);
        if (first) upcoming.push(first);
      }
    }
    setHero(upcoming[0], now);
    updateHeroStatus(previous, now);
  }
  function updateHeroStatus(activeNight, instant) {
    const live = selectedKey === todayKey();
    const state = live ? (activeNight ? restrictionStatus(activeNight, instant) :
      { level:'calm', label:'Before sunrise', desc:'Previous night’s times unavailable' }) :
      { level:'calm', label:'Selected date', desc:relativeKey(selectedKey) };
    const limits = live && SalahSolar.daylightRestrictions(dateAtNoonUTC(selectedKey), currentPlace.lat, currentPlace.lng)
      .find(window => isBetween(instant, window.start, window.end));
    if (live && !limits && (state.label === 'Between prayers' || state.label==='Fajr time ended')) {
      const [rise, noon] = SalahSolar.daylightRestrictions(dateAtNoonUTC(selectedKey), currentPlace.lat, currentPlace.lng);
      if (rise?.end <= instant && instant < noon?.start) {
        if (state.label==='Fajr time ended') state.desc=translate('Duha time')+' · '+translate('Until about {time}',{time:fmt(noon.start)});
        else {state.label='Duha time';state.desc='Until about '+fmt(noon.start);}
      }
    }
    if (limits) {
      if (state.label === 'Between prayers') state.label = 'Forbidden';
      state.level = 'caution';
      state.desc = 'Avoid general voluntary prayer until ' + fmt(limits.end);
    }
    const msg = $('heroLiveMessage');
    msg.textContent = state.label;
    msg.dataset.level = state.level;
    $('heroLiveTime').textContent = state.desc || '';
  }

  function render() {
    $('offlineIndicator').hidden=navigator.onLine !== false;
    renderDate();
    dayInfo = getDay(selectedKey);
    checkPrayerReminders();
    renderHijriDate();
    if (comparisonOpen()) renderComparison();
    if (!$('fastingPanel').hidden) renderFasting();
    if (!$('datesPanel').hidden) renderIslamicDates(todayKey());
    drawSunChart(dayInfo);
    $('timesTag').textContent = $('timezoneLabel').textContent;
    renderQibla();
    if (!dayInfo.valid) {
      note(currentPlace ? dayInfo.reason : ''); setHero(null, new Date()); $('heroHeading').textContent = 'PRAYER TIMES';
      $('prayerList').innerHTML = currentPlace ? '<p class="loading">Times unavailable for this date and location.</p>' : '';
      $('heroLiveMessage').textContent='Timing unavailable'; $('heroLiveTime').textContent='Check date and location'; loadComparison(); return;
    }
    renderNotice(dayInfo); renderHero(dayInfo); renderPrayerList(dayInfo);
    loadComparison();
  }

  function showSettings() {
    $('fajrAngleInput').value = cfg.fajrAngle; $('ishaAngleInput').value = cfg.ishaAngle;
    $('highLatSelect').value = 'tayba';
    renderMethodMigration();
    $('ishaLimit').value = cfg.ishaLimit;
    $('settingsStatus').textContent = '';
    const method = document.querySelector(`input[name="method"][value="${cfg.method}"]`);
    if (method) method.checked = true;
    renderLocationState();
    updateCustomVisibility();
  }
  function renderMethodMigration(){
    const el=$('legacyTimingNotice'),text=$('legacyTimingText'),btn=$('applySeasonalBackup');
    if(!el||!text||!btn)return;
    $('recommendedTimingNotice').hidden=cfg.activeSource==='hybrid-red';
    const usesAngles=cfg.activeSource==='angles'||cfg.activeSource==='moonsighting';
    $('missingAngleGroup').hidden=!usesAngles;
    const old=usesAngles&&cfg.highLatRule!=='tayba', mapped=!!cfg.migratedPreset;
    $('seasonalBackupSummary').hidden=old;
    el.hidden=!old&&!mapped;
    const parts=[];
    if(mapped) parts.push(translate('Your previously selected named angles are preserved under Custom angles.'));
    if(old) parts.push(translate('Current backup:')+' '+translate(summerRules[cfg.highLatRule])+'.');
    text.textContent=parts.join(' ');
    btn.hidden=!old;
  }
  function updateCustomVisibility() {
    const method = document.querySelector('input[name="method"]:checked')?.value;
    $('customAngles').classList.toggle('hidden', method !== 'custom');
  }

  function save() {
    const report = message => { $('settingsStatus').textContent = message; };
    const method = document.querySelector('input[name="method"]:checked')?.value || defaults.method;
    const fa = Number($('fajrAngleInput').value), ia = Number($('ishaAngleInput').value);
    const anglesValid = [fa, ia].every(a => Number.isFinite(a) && a >= 6 && a <= 22);
    if (method === 'custom' && !anglesValid) { report('Enter Fajr and Isha angles from 6° to 22°.'); return; }
    cfg = {
      ...cfg, method,
      fajrAngle:anglesValid ? fa : cfg.fajrAngle, ishaAngle:anglesValid ? ia : cfg.ishaAngle,
      ishaLimit:$('ishaLimit').value,
      highLatRule:cfg.highLatRule, migratedPreset:null
    };
    store();
    if (!browsing) selectedKey = todayKey();
    render();
    renderMethodMigration();
    report('Settings saved.');
  }

  function kmApart(a, b) {
    if (!a) return Infinity;
    const R = Math.PI / 180, dLat = (b.lat - a.lat) * R, dLng = (b.lng - a.lng) * R;
    const q = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(q)));
  }
  async function fetchJson(url) {
    const aborter = new AbortController();
    const timer = setTimeout(() => aborter.abort(), 6000);
    try {
      const r = await fetch(url, { signal: aborter.signal, cache: 'no-store' });
      if (!r.ok) throw new Error(`Lookup returned HTTP ${r.status}`);
      return await r.json();
    } finally { clearTimeout(timer); }
  }

  function locationName(lat, lng, zone) {
    const spot = { lat, lng };
    let nearest = null, distance = 2.5;
    for (const [name, area, pl, pn] of SalahRegion.places) {
      const d = kmApart(spot, { lat:pl, lng:pn });
      if (d < distance && SalahRegion.zone(pl, pn) === zone) {
        distance = d;
        nearest = name + ', ' + area;
      }
    }
    return nearest || 'GPS area ' + lat.toFixed(3) + '°, ' + lng.toFixed(3) + '°';
  }

  function displayLocation(place) {
    const location = place?.location || '';
    if (!isArabic || location.startsWith('GPS area ')) return translate(location);
    return location.split(', ').map(part => translate(part)).join('، ');
  }
  function setCurrentPlace(place) {
    if (currentPlace === place) { renderLocationState(); return; }
    if (currentPlace && (!place || currentPlace.timeZone !== place.timeZone || kmApart(currentPlace, place) >= 10)) {
      clearTimeout(toastTimer);
      $('reminderToast').hidden = true;
      if (locationSound) stopSound();
    }
    diagnosticEvent(place?'location-ready':'location-cleared');
    currentPlace = place;
    if (!place && (qiblaCompassOn || compassStarting)) stopCompass();
    resetMagneticCorrection();
    if (!browsing) selectedKey = todayKey();
    if (fastingFollowingToday) fastingKey = todayKey();
    render();
    if (place && !$('qiblaPanel').hidden) {
      maybeStartAndroidCompass();
      void loadVariation().then(renderQibla);
    }
  }
  function trackPosition(position) {
    if (document.hidden) return;
    const { latitude, longitude, accuracy } = position.coords;
    const stamp = position.timestamp, now = Date.now();
    // A delayed fix from a former city must not roll a newer timetable back.
    if (!Number.isFinite(stamp) || stamp < now - 30000 || stamp > now + 5000 || stamp < lastWebFix) { diagnosticEvent('stale-fix-ignored'); return; }
    lastWebFix = stamp;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180 || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1500) {
      locationIssue = 'Location is too imprecise. Try again outdoors.';
      setCurrentPlace(null);
      return;
    }
    const timeZone = SalahRegion.zone(latitude, longitude);
    if (!timeZone) {
      locationIssue = 'Prayer times and Qibla are available in the UK and Ireland.';
      setCurrentPlace(null);
      return;
    }
    locationIssue = '';
    const lat = Number(latitude.toFixed(5)), lng = Number(longitude.toFixed(5));
    const minimumMove = Math.max(0.15, (accuracy || 0) / 1000);
    if (timeZone === currentPlace?.timeZone && kmApart(currentPlace, { lat, lng }) < minimumMove) return;
    setCurrentPlace({ lat, lng, timeZone, location:locationName(lat, lng, timeZone) });
  }
  function clearAndroidSchedule() {
    scheduledPlace = null;
    lastPlanSignature = '';
    diagnosticEvent('alarms-cleared');
    native.send('clearPlan');
  }
  function trackAndroidPosition(message) {
    if (message.run !== geoRun || document.hidden || !nativeVisible || geoWatch === null) return;
    if (message.status !== 'fix') {
      const issues = {
        denied:'Allow location for Salah in Android settings, then try again.',
        disabled:'Turn on Location in Android settings, then try again.',
        approximate:'Turn on Precise location for Salah in Android settings, then try again.',
        poor:'Location is too imprecise. Try again outdoors.',
        waiting:'Could not get your location. Try again or move outdoors.'
      };
      if (!Object.hasOwn(issues, message.status)) return;
      locationIssue = issues[message.status];
      if (message.status === 'denied') clearAndroidSchedule();
      if (message.status === 'denied' || message.status === 'disabled') stopTracking();
      else setCurrentPlace(null);
      return;
    }
    const { lat, lng, accuracy, fixedAt } = message;
    if (![lat, lng, accuracy, fixedAt].every(Number.isFinite) || Math.abs(lat) > 90 ||
        Math.abs(lng) > 180 || accuracy < 0 || accuracy > 1500) return;
    const timeZone = SalahRegion.zone(lat, lng);
    const place = { lat:+lat.toFixed(5), lng:+lng.toFixed(5), timeZone, accuracy, fixedAt };
    const previous = scheduledPlace;
    const nearby = Math.max(.15, accuracy / 1000);
    if (timeZone && previous?.timeZone === timeZone && kmApart(previous, place) < nearby) {
      movementCandidate = null;
      locationIssue = '';
      if (!currentPlace) {
        scheduledPlace = { ...previous, accuracy, fixedAt };
        setCurrentPlace(scheduledPlace);
      }
      return;
    }
    if (previous || movementCandidate || !timeZone) {
      if (!movementCandidate || movementCandidate.timeZone !== timeZone || kmApart(movementCandidate, place) > nearby) {
        movementCandidate = place;
        if (!timeZone || previous?.timeZone !== timeZone || kmApart(previous, place) >= 10) {
          // Hide a distant origin even if the new city is in the same time zone.
          // Clear its alarms before waiting for the confirming fix.
          if (previous) clearAndroidSchedule();
          locationIssue = 'Checking your new location…';
          setCurrentPlace(null);
        }
        return;
      }
      if (fixedAt - movementCandidate.fixedAt < 1000) return;
    }
    movementCandidate = null;
    if (!timeZone) {
      locationIssue = 'Prayer times and Qibla are available in the UK and Ireland.';
      if (scheduledPlace !== null) clearAndroidSchedule();
      setCurrentPlace(null);
      return;
    }
    locationIssue = '';
    place.location = locationName(place.lat, place.lng, timeZone);
    scheduledPlace = place;
    setCurrentPlace(place);
  }
  function stopTracking() {
    geoRun++;
    if (geoWatch !== null) {
      if (native) native.send('stopLocation');
      else navigator.geolocation.clearWatch(geoWatch);
    }
    geoWatch = null;
    movementCandidate = null;
    setCurrentPlace(null);
  }
  function startTracking(prompt = false) {
    if (!cfg.permissionSetupDone || !cfg.useDeviceLocation || requestingLaunchMotion ||
        document.hidden || !nativeVisible || !canUseLocation || (!native && trackingDenied) || geoWatch !== null) return;
    const run = ++geoRun;
    lastWebFix = 0;
    locationIssue = '';
    if (native) {
      geoWatch = run;
      native.send('startLocation', { run, prompt });
      renderLocationState();
      return;
    }
    geoWatch = navigator.geolocation.watchPosition(position => {
      if (run === geoRun) trackPosition(position);
    }, error => {
      if (run !== geoRun || document.hidden) return;
      if (error.code === 1) {
        locationIssue = 'Allow location in your browser settings, then try again.';
        trackingDenied = true;
        stopTracking();
      } else {
        locationIssue = 'Could not get your location. Try again or move outdoors.';
        setCurrentPlace(null);
      }
    }, { enableHighAccuracy:true, timeout:15000, maximumAge:0 });
    renderLocationState();
  }
  function requestDeviceLocation() {
    cfg.permissionSetupDone = true;
    cfg.useDeviceLocation = true;
    trackingDenied = false;
    store();
    if (geoWatch !== null) stopTracking();
    startTracking(true);
  }

  const iconAsset = (design, palette, size) => './icons/art/' + palette + '/' + design + '-' + size + '.png';
  const paletteChoices = $('paletteChoices');
  paletteChoices.innerHTML = Object.entries(palettes).map(([id, label]) =>
    `<button type="button" class="palette-choice" data-palette="${id}"><span class="palette-sample" aria-hidden="true"><i></i><i></i><i></i><img class="palette-icon" alt="" width="21" height="21"/></span>${label}</button>`).join('');
  const iconChoices = $('iconChoices');
  iconChoices.innerHTML = Object.entries(iconDesigns).map(([id, label]) =>
    '<button type="button" data-icon-choice="' + id + '"><img width="42" height="42" alt=""/><span>' + label + '</span></button>').join('');

  function placeDateControls() {
    const horizon = cfg.layout === 'horizon' && !!currentPlace;
    const dateSlot = $('horizonDateSlot');
    dateSlot.hidden = !horizon;
    const dateParent = horizon ? dateSlot : $('prayerHeading');
    const dateControls = $('prayerDateControls');
    if (dateControls.parentNode !== dateParent) dateParent.append(dateControls);
  }
  function applyAppearance() {
    document.body.dataset.layout = cfg.layout;
    document.body.dataset.accent = cfg.accent;
    $('settingsLayout').value = cfg.layout;
    $('settingsLanguage').value = cfg.language;
    placeDateControls();
    for (const choice of paletteChoices.children) {
      choice.setAttribute('aria-pressed', choice.dataset.palette === cfg.accent);
      choice.querySelector('img').src = iconAsset(cfg.iconChoice, choice.dataset.palette, 180);
    }
    const background = getComputedStyle(document.body).getPropertyValue('--bg').trim();
    document.documentElement.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]').content = background;
    const iconKey = cfg.accent + '-' + cfg.iconChoice;
    $('tabIcon').href = iconAsset(cfg.iconChoice, cfg.accent, 192);
    $('touchIcon').href = iconAsset(cfg.iconChoice, cfg.accent, 180);
    $('brandIcon').src = $('touchIcon').href;
    $('appManifest').href = './manifest-' + iconKey + '.webmanifest';
    for (const choice of iconChoices.children) {
      choice.setAttribute('aria-pressed', choice.dataset.iconChoice === cfg.iconChoice);
      choice.querySelector('img').src = iconAsset(choice.dataset.iconChoice, cfg.accent, 180);
    }
    $('homeIconPreview').src = $('touchIcon').href;
    $('homeIconName').textContent = iconDesigns[cfg.iconChoice];
    $('homeIconPage').href = './install/' + iconKey + '.html';
    $('homeIconURL').value = $('homeIconPage').href;
    $('homeIconURL').hidden = true;
    $('homeIconHelp').textContent = isStandalone() ? 'Safari sets the icon when you add Salah to the Home Screen.' :
      'Open the icon page in Safari to add this design to your Home Screen.';
    if (native) native.send('appearance', { palette:cfg.accent, shape:cfg.iconChoice, layout:cfg.layout });
  }
  function changeAppearance(kind, value) {
    cfg[kind] = value;
    store();
    applyAppearance();
    if (kind === 'layout') drawSunChart(dayInfo);
  }
  $('settingsLayout').addEventListener('change', () => changeAppearance('layout', $('settingsLayout').value));
  $('settingsLanguage').addEventListener('change', () => {
    cfg.language = $('settingsLanguage').value;
    store();
    location.reload();
  });
  paletteChoices.addEventListener('click', event => {
    const choice = event.target.closest('[data-palette]');
    if (choice) changeAppearance('accent', choice.dataset.palette);
  });
  iconChoices.addEventListener('click', event => {
    const choice = event.target.closest('[data-icon-choice]');
    if (choice) changeAppearance('iconChoice', choice.dataset.iconChoice);
  });
  $('homeIconPage').hidden = !!native || isStandalone();
  $('copyIconPage').hidden = !!native || !isStandalone();
  $('iphoneWidgetSettings').hidden = !!native;
  async function copyIphoneProfile(response,field) {
    field.hidden=true;
    if (!currentPlace) {
      response.textContent = translate('Use my location before copying widget settings.');
      return;
    }
    const { lat, lng, location:placeName } = currentPlace;
    const { accent, language, method, fajrAngle, ishaAngle, activeSource, highLatRule, ishaLimit } = cfg;
    const website = location.protocol === 'https:' ? location.origin + location.pathname : '';
    let customId=null;
    if(cfg.soundChoice==='custom'){
      customId='missing';
      try {
        const sound=savedSound||await audioData('read');
        if(sound){
          const coded=await new Promise((resolve,reject)=>{
            const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(sound);
          });
          let a=2166136261,b=5319;
          for(let i=0;i<coded.length;i++){const c=coded.charCodeAt(i);a=Math.imul(a^c,16777619);b=(Math.imul(b,31)+c)|0;}
          customId='v1:'+coded.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);
        }
      } catch {}
    }
    field.value = JSON.stringify({ kind:'salah-widget', version:1, website,
      lat, lng, name:displayLocation(currentPlace) || placeName, accent, language, method, fajrAngle,
      ishaAngle, activeSource, highLatRule, ishaLimit, alertPrefs:{endEnabled:cfg.endReminderEnabled,lead:cfg.reminderEnabled ? cfg.reminderLead : 0,soundChoice:cfg.soundChoice,soundVolume:cfg.soundVolume,customId} });
    try {
      await navigator.clipboard.writeText(field.value);
      field.hidden = true;
      response.textContent = translate('Copied. Open Scriptable and choose Import Salah settings.');
    } catch {
      field.hidden = false;
      field.focus();
      field.select();
      response.textContent = translate('Copy the selected settings and open Scriptable.');
    }
  }
  $('copyWidgetSettings').addEventListener('click',()=>copyIphoneProfile($('widgetSettingsStatus'),$('widgetSettingsText')));
  $('iosCopySettings').addEventListener('click',()=>copyIphoneProfile($('iosCopyStatus'),$('iosPasteFallback')));
  $('homeIconHelp').hidden = !!native;
  if (native) $('iconFastingBackup').querySelector('.setting-hint').hidden = true;
  $('copyIconPage').addEventListener('click', async () => {
    const field = $('homeIconURL');
    try {
      await navigator.clipboard.writeText(field.value);
      $('homeIconHelp').textContent = 'Open the copied link in Safari. Use Share → Add to Home Screen.';
    } catch {
      field.hidden = false;
      field.focus();
      field.select();
      $('homeIconHelp').textContent = 'Copy this link and open it in Safari.';
    }
  });
  applyAppearance();

  $('saveSettings').addEventListener('click', save);
  $('settingsDialog').querySelector('form').addEventListener('submit', e => { e.preventDefault(); save(); });
  document.querySelectorAll('input[name="method"]').forEach(r => r.addEventListener('change', updateCustomVisibility));

  function showDate(key) {
    selectedKey = key;
    browsing = key !== todayKey();
    render();
  }
  for (const [id, step] of [['previousDay', -1], ['nextDay', 1], ['comparePrevious', -1], ['compareNext', 1]]) {
    $(id).addEventListener('click', () => showDate(dayShift(selectedKey, step)));
  }
  $('comparisonPanel').addEventListener('toggle', () => { if (comparisonOpen()) renderComparison(); });
  $('summerCompare').addEventListener('toggle', () => { if ($('summerCompare').open) renderSummerComparison(); });
  $('dateButton').addEventListener('click', () => {
    const input = $('nativeDate');
    try { if (typeof input.showPicker === 'function') { input.showPicker(); return; } } catch {}
    input.focus();
    input.click();
  });
  $('nativeDate').addEventListener('change', () => {
    const key = $('nativeDate').value;
    if (/^\d{4}-\d\d-\d\d$/.test(key) && Number.isFinite(+dateAtNoonUTC(key))) showDate(key);
  });
  function pauseLocationAndCompass() {
    clearTimeout(reminderTimer);
    if (qiblaCompassOn || compassStarting) stopCompass();
    stopTracking();
    if (native || repeatTimer !== null) stopSound();
  }
  window.addEventListener('pagehide', pauseLocationAndCompass);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    startTracking();
    maybeStartAndroidCompass();
    maybeStartWebCompass(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseLocationAndCompass();
    else {
      if (!browsing) selectedKey = todayKey();
      if (fastingFollowingToday) fastingKey = todayKey();
      render();
      startTracking();
      maybeStartAndroidCompass();
      maybeStartWebCompass(false);
      cacheAdhansAutomatically();
      renderNotificationControl();
    }
  });
  setInterval(() => {
    if (document.hidden || $('today').hidden || selectedKey !== todayKey()) return;
    const now = Date.now();
    renderHijriDate(now);
    if (currentHero && currentHero.at <= now && dayInfo?.valid) {
      renderHero(dayInfo);
      renderPrayerList(dayInfo);
    } else updateCountdown(now);
  }, 1000);
  let lastToday = todayKey();
  setInterval(() => {
    if (document.hidden) return;
    const localDay = todayKey();
    if (localDay !== lastToday) {
      if (!browsing) selectedKey = localDay;
      if (fastingFollowingToday) fastingKey = localDay;
      lastToday = localDay;
      render();
    }
    if (dayInfo?.valid && selectedKey === localDay && !$('today').hidden) {
      renderHero(dayInfo);
      updateSunChart(Date.now());
      if (Date.now() - lastListRefresh >= 15000) renderPrayerList(dayInfo);
    }
    if (!$('datesPanel').hidden) renderIslamicDates(localDay);
    checkPrayerReminders();
    if (navigator.onLine && providerSelected() &&
        [...failedOnline.values()].some(at => Date.now() - at >= 120000)) loadComparison();
  }, 15000);

  $('applySeasonalBackup')?.addEventListener('click',()=>{
    cfg.highLatRule='tayba';cfg.migratedPreset=null;
    store();render();renderMethodMigration();
    $('settingsStatus').textContent=translate('Seasonal Tayba reference selected.');
  });
  $('applyRecommendedTiming').addEventListener('click',()=>{
    cfg.activeSource='hybrid-red'; store(); render(); renderMethodMigration();
    $('settingsStatus').textContent=translate('Recommended timing selected.');
  });
  $('sourcePicker').addEventListener('click', e => {
    const btn = e.target.closest('button[data-source]');
    if (!btn || btn.disabled) return;
    cfg.activeSource = btn.dataset.source;
    store(); render(); renderMethodMigration();
  });

  $('refreshSources').addEventListener('click', () => {
    loadComparison(true);
    renderComparison();
  });

  const audio = SalahAudio.create(cfg.soundVolume);
  const reminderNotes = [[550, 0, .25, .09], [740, .27, .30, .09]];
  const softNotes = [[660, 0, .42, .12], [830, .4, .55, .11]];
  const bellNotes = [[880, 0, .7, .15], [1320, .12, .65, .09]];
  const alignmentNotes = [[740, 0, .13, .08], [990, .14, .24, .10]];
  const isIOS = !native && (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const bundledAdhan = 'adhan-damascus';
  const ADHAN_RECORDINGS = Object.freeze({
    'adhan-abu-bakr':'https://raw.githubusercontent.com/alsuleiman-lab/athkar-audio/main/fajr-adhan/fajr-abu-bakr.mp3',
    'adhan-fajr-abu-bakr':'https://raw.githubusercontent.com/alsuleiman-lab/athkar-audio/main/fajr-adhan/abu-bakr.mp3',
    'adhan-damascus':'./media/damascus.mp3'
  });
  const adhanSelected = () => cfg.soundVolume > 0 && Object.hasOwn(ADHAN_RECORDINGS, cfg.soundChoice);
  const recordings = new Map(), pendingRecordings = new Map();
  let repeatTimer = null;
  const chimeChoice = choice => choice === 'soft' || choice === 'bell';
  let savedSound, customUpdate = 0, lastAudioCacheAttempt = null, toastTimer, soundRequest = 0;
  let locationSound = false;

  function audioDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(Error('Local media storage unavailable')); return; }
      const request = indexedDB.open('salah-local-media-v3', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('audio')) request.result.createObjectStore('audio');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || Error('Storage error'));
      request.onblocked = () => reject(Error('Media storage is busy'));
    });
  }
  async function audioData(action, blob, key = 'custom') {
    const db = await audioDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('audio', action === 'read' ? 'readonly' : 'readwrite');
        const store = tx.objectStore('audio');
        const req = action === 'read' ? store.get(key) : action === 'write' ? store.put(blob, key) : store.delete(key);
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error || Error('Media storage operation failed'));
        tx.onerror = () => reject(tx.error || req.error || Error('Media storage unavailable'));
      });
    } finally { db.close(); }
  }
  async function loadCustomSound() {
    const update = customUpdate;
    try {
      const blob = await audioData('read');
      if (update !== customUpdate) return;
      savedSound = blob;
      $('savedAudioStatus').textContent = blob ? 'Saved locally · ' + (blob.size / 1048576).toFixed(1) + ' MB' :
        'No imported audio saved.';
    } catch { $('savedAudioStatus').textContent = 'Custom audio storage is unavailable.'; }
  }
  async function readStoredRecording(choice) {
    if (recordings.has(choice)) return recordings.get(choice);
    let blob;
    try { blob = await audioData('read', null, choice); } catch {}
    if (!blob && native && choice !== bundledAdhan) {
      try {
        const cached = await fetch('./adhan/' + choice + '.mp3');
        if (cached.ok) blob = await cached.blob();
      } catch {}
    }
    if (blob) recordings.set(choice, blob);
    return blob;
  }
  async function readRecording(choice) {
    if (recordings.has(choice)) return recordings.get(choice);
    if (pendingRecordings.has(choice)) return pendingRecordings.get(choice);
    const task = (async () => {
      let blob = await readStoredRecording(choice);
      if (!blob && (navigator.onLine || choice === bundledAdhan)) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetch(ADHAN_RECORDINGS[choice], { cache:'force-cache', signal:controller.signal });
          if (!response.ok) return null;
          blob = await response.blob();
          if (blob.size < 10000 || blob.size > 8 * 1048576) return null;
          try { await audioData('write', blob, choice); } catch {}
        } catch { return null; }
        finally { clearTimeout(timer); }
      }
      if (blob) recordings.set(choice, blob);
      return blob;
    })();
    pendingRecordings.set(choice, task);
    try { return await task; } finally { pendingRecordings.delete(choice); }
  }
  function cacheAdhansAutomatically() {
    if (native) {
      if (navigator.onLine) native.send('prepareAdhan');
      return;
    }
    if (lastAudioCacheAttempt !== null && Date.now() - lastAudioCacheAttempt < 600000) return;
    lastAudioCacheAttempt = Date.now();
    for (const choice of Object.keys(ADHAN_RECORDINGS)) void readRecording(choice);
  }

  function stopSound() {
    soundRequest++;
    locationSound = false;
    clearTimeout(repeatTimer);
    repeatTimer = null;
    audio.stop();
  }

  async function playSound(choice = cfg.soundChoice, fromTap = false, canStart = () => true) {
    stopSound();
    const request = soundRequest;
    locationSound = !fromTap;
    const status = $('soundStatus');
    if (choice === 'off' || chimeChoice(choice)) {
      const ready = await (fromTap ? audio.unlock() : audio.resume());
      if (request !== soundRequest || !canStart()) return false;
      if (choice === 'off') { status.textContent = ready ? 'Prayer-time sound is silent. Reminder audio is ready.' : 'Prayer-time sound is silent.'; return false; }
      const notes = choice === 'bell' ? bellNotes : softNotes;
      const playing = ready && !document.hidden && audio.chime(notes);
      if (playing && cfg.soundRepeat) {
        const repeat = () => {
          repeatTimer = null;
          if (request !== soundRequest || !cfg.soundRepeat || document.hidden || !audio.chime(notes)) return;
          repeatTimer = setTimeout(repeat, 1750);
        };
        repeatTimer = setTimeout(repeat, 1750);
      }
      status.textContent = playing ? (cfg.soundRepeat ? 'Repeating. Tap Stop to end.' : 'Playing chime.') :
        'Tap Play sound to start audio for this session.';
      return playing;
    }

    status.textContent = 'Loading sound…';
    const mayUseBackup = !isIOS && !fromTap && choice !== bundledAdhan && Object.hasOwn(ADHAN_RECORDINGS, choice);
    const active = () => request === soundRequest && canStart();
    const start = recording => audio.play(recording === 'custom' ? Promise.resolve(savedSound) : readRecording(recording),
      (fromTap && navigator.onLine) || recording === bundledAdhan ? ADHAN_RECORDINGS[recording] : null,
      fromTap, () => { status.textContent = 'Audio finished.'; }, active);
    try {
      if (choice === 'custom' && !savedSound) throw Error('Import an audio file first.');
      let recording = mayUseBackup && !await readStoredRecording(choice) ? bundledAdhan : choice;
      if (!active()) return false;
      let mode;
      try { mode = await start(recording); }
      catch (error) {
        if (!mayUseBackup || recording === bundledAdhan || !audio.ready() || !active()) throw error;
        recording = bundledAdhan;
        mode = await start(recording);
      }
      if (!mode || request !== soundRequest) return false;
      status.textContent = recording !== choice ? 'Playing the Dimashqiya backup adhan.' :
        mode === 'device' && isIOS ? 'Playing. Use the iPhone’s volume buttons for this recording.' :
        choice === 'custom' ? 'Playing your sound.' : 'Playing adhan.';
      return true;
    } catch (error) {
      if (request !== soundRequest) return false;
      status.textContent = error instanceof DOMException ? 'Audio playback was blocked. Tap Play sound with Salah open.' : error.message;
      return false;
    }
  }

  $('customAudio').addEventListener('change', async () => {
    const file = $('customAudio').files?.[0];
    if (!file) return;
    if (!(file.type.startsWith('audio/') || /[.](mp3|m4a|wav|aac|ogg|flac)$/i.test(file.name)) || !file.size || file.size > 8 * 1048576) {
      $('soundStatus').textContent = 'Choose an audio file up to 8 MB.';
      return;
    }
    const update = ++customUpdate;
    try {
      await audioData('write', file);
      if (update !== customUpdate) return;
      savedSound = file;
      stopSound();
      cfg.soundChoice = 'custom';
      updateSoundControls();
      $('savedAudioStatus').textContent = 'Saved locally · ' + (file.size / 1048576).toFixed(1) + ' MB';
      $('soundStatus').textContent = 'Sound saved. Tap Play sound to check it.';
      store();
    } catch { $('soundStatus').textContent = 'Could not save the imported sound.'; }
  });
  $('clearAudio').addEventListener('click', async () => {
    const update = ++customUpdate;
    try {
      await audioData('delete');
      if (update !== customUpdate) return;
      stopSound();
      savedSound = null;
      $('customAudio').value = '';
      $('savedAudioStatus').textContent = 'No imported audio saved.';
      if (cfg.soundChoice === 'custom') { cfg.soundChoice = 'soft'; updateSoundControls(); store(); }
      $('soundStatus').textContent = 'Saved sound removed.';
    } catch { $('soundStatus').textContent = 'Could not remove the saved sound.'; }
  });
  function updateSoundControls() {
    $('soundChoice').value = cfg.soundChoice;
    $('repeatChimeControl').hidden = !chimeChoice(cfg.soundChoice);
    $('repeatChime').checked = cfg.soundRepeat;
    $('iosCustomTransfer').hidden = cfg.soundChoice!=='custom';
    $('customSoundPanel').open = cfg.soundChoice === 'custom';
    if (nativeReady) renderNotificationControl();
  }
  updateSoundControls();
  $('soundVolume').value = String(cfg.soundVolume);
  $('soundVolumeLabel').textContent = cfg.soundVolume + '%';
  $('iosVolumeNote').hidden = !isIOS;
  $('iosClosedSetup').hidden = !isIOS;
  $('iosUseScriptable').checked = cfg.iosUseScriptable===true;
  $('iosUseScriptable').addEventListener('change',()=>{cfg.iosUseScriptable=$('iosUseScriptable').checked;store();renderNotificationControl();});
  $('soundVolume').addEventListener('input', () => {
    cfg.soundVolume = Number($('soundVolume').value);
    $('soundVolumeLabel').textContent = cfg.soundVolume + '%';
    audio.setLevel(cfg.soundVolume);
    if (native) {
      native.send('setAdhanVolume', { volume:Math.round(cfg.soundVolume) });
      renderNotificationControl();
    }
    store();
  });
  $('soundChoice').addEventListener('change', () => {
    stopSound();
    native?.send('stopAdhan');
    cfg.soundChoice = $('soundChoice').value;
    updateSoundControls();
    store();
    $('soundStatus').textContent = 'Sound saved. Tap Play sound to hear it.';
  });
  $('repeatChime').addEventListener('change', () => {
    cfg.soundRepeat = $('repeatChime').checked;
    if (!cfg.soundRepeat && repeatTimer !== null) {
      stopSound();
      $('soundStatus').textContent = 'Sound stopped.';
    }
    if (native && !cfg.soundRepeat && nativeStatus?.chimePlaying) native.send('stopAdhan');
    store();
  });
  $('testSound').addEventListener('click', () => { void playSound(cfg.soundChoice, true).then(updateAndroidForegroundAudio); });
  $('stopSound').addEventListener('click', () => {
    stopSound();
    native?.send('stopAdhan');
    $('soundStatus').textContent = 'Sound stopped.';
  });
  $('iosSaveCustom').addEventListener('click',async()=>{
    const sound=savedSound || await audioData('read').catch(()=>null);
    if (!sound) { $('iosCopyStatus').textContent=translate('No imported audio saved.'); return; }
    const ext=({'audio/mpeg':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/wav':'wav','audio/x-wav':'wav','audio/aac':'aac'})[sound.type]||'audio';
    const url=URL.createObjectURL(sound);
    const link=document.createElement('a');link.href=url;link.download='Salah-custom-adhan.'+ext;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  void loadCustomSound();

  const { minute } = SalahAlerts;
  const deliveredAlertsKey = 'salah-delivered-prayer-alerts';
  let reminderTimer = null, testingNotification = false;
  let nativeStatus, lastPlanSignature = '', lastForegroundAudio;
  const channelButtons = [...document.querySelectorAll('[data-alert-settings]')];
  const wakeLeads = [0, 5, 10, 15, 20, 25, 30, 45, 60, 90, 120];
  const wakeInputs = ['wakeFajr', 'wakeFajrLead', 'wakeIsha', 'wakeIshaLead'].map($);
  for (const select of [$('wakeFajrLead'), $('wakeIshaLead')]) {
    for (const lead of wakeLeads) {
      select.append(new Option(lead ? translate('{minutes} minutes before', { minutes:lead }) : translate('At the time'), lead));
    }
  }
  let deliveredAlerts = new Set();
  try { deliveredAlerts = new Set(JSON.parse(sessionStorage.getItem('salah-reminders') || '[]')); } catch {}

  function notificationPermission() {
    if (!window.isSecureContext || (isIOS && !isStandalone()) || !navigator.serviceWorker ||
        typeof window.Notification?.requestPermission !== 'function' ||
        typeof window.ServiceWorkerRegistration?.prototype.showNotification !== 'function') return 'unavailable';
    return Notification.permission;
  }
  function renderNotificationControl(result = '') {
    if (native) {
      const wantsAdhan = adhanSelected();
      const wantsPrayerAlarm = wantsAdhan || (chimeChoice(cfg.soundChoice) && cfg.soundVolume > 0);
      const wantsWakeAlarm = nativeStatus?.wake?.fajr || nativeStatus?.wake?.isha;
      const audioReady = cfg.soundChoice === bundledAdhan || (nativeStatus?.regularAdhanReady &&
        (cfg.soundChoice !== 'adhan-abu-bakr' || nativeStatus.fajrAdhanReady));
      const testPending = nativeStatus?.testAt > Date.now() && !nativeStatus.error;
      const canNotify = nativeStatus?.notifications;
      const issues = [];
      $('nativeAdhanStatus').hidden = !wantsAdhan;
      $('nativeAdhanStatus').textContent = audioReady ? 'Scheduled adhan is ready offline.' :
        nativeStatus?.downloadingAdhan ? 'Downloading the adhan…' :
          'Dimashqiya is ready as a backup while your selected adhan is unavailable.';
      $('retryAndroidAdhan').hidden = !wantsAdhan || audioReady || nativeStatus?.downloadingAdhan;
      $('browserNotificationHelp').hidden = true;
      $('prayerStatusControl').hidden = !nativeStatus || typeof nativeStatus.showPrayerStatus !== 'boolean';
      $('showPrayerStatus').checked = nativeStatus?.showPrayerStatus === true;
      $('allowAndroidNotifications').hidden = !nativeStatus || nativeStatus.notifications;
      $('allowAndroidAlarms').hidden = !nativeStatus || nativeStatus.exact;
      const fullScreenOff = nativeStatus?.wake?.fullScreen === false;
      $('allowAlarmScreen').hidden = !canNotify || !fullScreenOff || (!wantsPrayerAlarm && !wantsWakeAlarm);
      const blocked = {
        prayers: nativeStatus?.prayerAlerts === false || (wantsPrayerAlarm && nativeStatus?.prayerSound === false),
        prayerAlarm: wantsPrayerAlarm && nativeStatus?.prayerAlarmPopOnScreen === false,
        reminders: cfg.reminderEnabled && nativeStatus?.reminderAlerts === false,
        isha: nativeStatus?.ishaAlerts === false,
        playback: wantsPrayerAlarm && nativeStatus?.adhanControls === false,
        prayerStatus: nativeStatus?.showPrayerStatus === true && nativeStatus?.prayerStatusAlerts === false
      };
      for (const button of channelButtons) {
        const kind = button.dataset.alertSettings;
        button.hidden = !canNotify || !(kind === 'prayerAlarm' ? wantsPrayerAlarm : blocked[kind]);
      }
      if (canNotify && blocked.prayers) issues.push('Turn on Prayer times and choose Alert in Android.');
      if (canNotify && blocked.prayerAlarm) issues.push('Allow Prayer alarms to pop up on your screen in Android notification settings.');
      if (canNotify && fullScreenOff && (wantsPrayerAlarm || wantsWakeAlarm))
        issues.push('Allow full-screen alarms to show the alarm screen when your phone is locked.');
      if (canNotify && blocked.reminders) issues.push('Prayer reminders are off in Android.');
      if (canNotify && blocked.isha) issues.push('The Isha alarm is off or silent in Android.');
      if (canNotify && blocked.playback) issues.push('Allow Adhan playback notifications so you can stop the sound.');
      if (cfg.soundVolume > 0 && nativeStatus?.alarmVolumeOn === false) issues.push('Turn up Alarms in Android’s volume controls.');
      if (nativeStatus?.backgroundRestricted) issues.push('Android is restricting Salah in the background. Check its battery settings.');
      $('openAndroidBattery').hidden = !nativeStatus?.backgroundRestricted;
      $('androidAlertHelp').textContent = issues.map(issue => translate(issue)).join(' ');
      $('androidAlertHelp').hidden = !issues.length;
      $('testNotification').hidden = !canNotify || !nativeStatus?.exact || nativeStatus?.prayerAlerts === false;
      $('testNotification').textContent = wantsAdhan ? 'Test adhan in 30 seconds' : 'Test alert in 30 seconds';
      $('testNotification').disabled = testPending || blocked.playback || !!nativeStatus?.wake?.playback;
      $('notificationStatus').textContent = result || androidAlertStatus();
      $('notificationStatus').hidden = false;
      const lastTest = $('androidTestStatus');
      lastTest.hidden = !nativeStatus?.lastTestAt;
      if (!lastTest.hidden) {
        const time = new Date(nativeStatus.lastTestAt).toLocaleTimeString(uiLocale, {
          hour:'numeric', minute:'2-digit', hourCycle:'h12'
        });
        const playback = nativeStatus.lastTestAdhan ? ' ' + nativeStatus.lastTestAdhan : '';
        lastTest.textContent = nativeStatus.lastTestRan ? 'Android ran the last test at ' + time + '.' + playback :
          'Android missed the test scheduled for ' + time + '. Check permissions and battery settings, then try again.';
      }
      const lastAdhanStatus = $('lastAdhanStatus');
      const lastAdhan = nativeStatus?.lastAdhan;
      lastAdhanStatus.hidden = !lastAdhan?.at;
      if (!lastAdhanStatus.hidden) {
        const time = new Intl.DateTimeFormat(uiLocale, { timeZone:nativeStatus.place?.timeZone,
          day:'numeric', month:'short', hour:'numeric', minute:'2-digit', hourCycle:'h12' }).format(lastAdhan.at);
        lastAdhanStatus.textContent = translate('Last adhan · {prayer} · {time}', { prayer:lastAdhan.prayer, time }) + ' · ' + lastAdhan.result;
      }
      const lastScreen = nativeStatus?.lastAlarmScreen;
      const lastScreenStatus = $('lastAlarmScreenStatus');
      lastScreenStatus.hidden = !lastScreen?.at;
      if (!lastScreenStatus.hidden) {
        const time = new Intl.DateTimeFormat(uiLocale, { timeZone:nativeStatus.place?.timeZone,
          day:'numeric', month:'short', hour:'numeric', minute:'2-digit', hourCycle:'h12' }).format(lastScreen.at);
        const outcome = [lastScreen.phone, lastScreen.request,
          lastScreen.opened || translate('The alarm screen did not open.'),
          lastScreen.doNotDisturb && translate('Do not disturb was on.')];
        lastScreenStatus.textContent = [translate('Last alarm screen · {time}', { time }), ...outcome].filter(Boolean).join(' ');
      }
      renderWakeControl();
      renderPlaybackControls();
      return;
    }
    const permission = notificationPermission();
    const button = $('testNotification');
    button.hidden = permission === 'unavailable' || permission === 'denied';
    button.disabled = testingNotification;
    button.textContent = isIOS ? translate(permission === 'granted' ? 'Website banner test' : 'Allow website banners') : permission === 'granted' ? 'Send test notification' : 'Allow notifications';
    if (isIOS && cfg.iosUseScriptable) button.hidden=true;
    const text = permission === 'denied' ? 'Allow Salah notifications in your device settings.' :
      permission !== 'unavailable' ? result :
      isIOS && !isStandalone() ? 'Open Salah from your Home Screen to allow notifications.' :
        'This browser can show reminders inside Salah.';
    $('notificationStatus').textContent = text || (isIOS && !cfg.iosUseScriptable && permission!=='unavailable' ? translate('This website test only works with Salah open. Use the test inside Scriptable to check lock-screen delivery.') : '');
    $('notificationStatus').hidden = !$('notificationStatus').textContent;
  }
  async function showPhoneNotification(title, body, tag, silent, stillDue = () => true) {
    if (notificationPermission() !== 'granted') return false;
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active || !stillDue()) return false;
      await registration.showNotification(translate(title), { body:translate(body), tag, silent, icon:$('tabIcon').href });
      return true;
    } catch { return false; }
  }
  $('testNotification').addEventListener('click', async () => {
    if (native) {
      native.send('testAlert', { soundChoice:cfg.soundChoice, volume:Math.round(cfg.soundVolume) });
      return;
    }
    if (testingNotification) return;
    testingNotification = true;
    renderNotificationControl();
    let result = '';
    try {
      const permission = notificationPermission();
      const allowed = permission === 'default' ? await Notification.requestPermission() : permission;
      if (allowed === 'granted') {
        const sent = await showPhoneNotification('Salah test notification',
          'Prayer notifications can appear while Salah is open.', 'salah-test', cfg.soundVolume === 0);
        result = sent ? 'Test notification sent.' : 'Could not show the test. Reload Salah and try again.';
      }
    } catch {
      result = 'Could not ask for notification access.';
    } finally {
      testingNotification = false;
      renderNotificationControl(result);
    }
  });
  $('allowAndroidNotifications').addEventListener('click', () => native?.send('allowNotifications'));
  $('showPrayerStatus').addEventListener('change', event => {
    const show = event.target.checked;
    native?.send('showPrayerStatus', { show });
    if (show && nativeStatus?.notifications === false) native?.send('allowNotifications');
  });
  $('allowAndroidAlarms').addEventListener('click', () => native?.send('allowExact'));
  $('allowAlarmScreen').addEventListener('click', () => native?.send('allowFullScreen'));
  $('retryAndroidAdhan').addEventListener('click', () => native?.send('prepareAdhan'));
  $('openAndroidBattery').addEventListener('click', () => native?.send('openBatterySettings'));
  for (const button of channelButtons)
    button.addEventListener('click', () => native?.send('alertSettings', { alert:button.dataset.alertSettings }));

  function renderWakeControl() {
    const wake = nativeStatus?.wake;
    $('wakeCard').hidden = !wake;
    if (!wake) return;
    $('wakeFajr').checked = wake.fajr;
    $('wakeIsha').checked = wake.isha;
    $('wakeFajrLead').value = wake.fajrLead ?? 0;
    $('wakeIshaLead').value = wake.ishaLead ?? 10;
    $('wakeFajrLead').disabled = !wake.fajr;
    $('wakeIshaLead').disabled = !wake.isha;
    const clock = new Intl.DateTimeFormat(uiLocale, {
      timeZone:nativeStatus.place?.timeZone, weekday:'short', hour:'numeric', minute:'2-digit', hourCycle:'h12'
    });
    $('wakeFajrTime').textContent = wake.nextFajr ? clock.format(wake.nextFajr) : '';
    $('wakeIshaTime').textContent = wake.nextIsha ? clock.format(wake.nextIsha) : '';
    const soundChosen = adhanSelected() || chimeChoice(cfg.soundChoice);
    const soundAvailable = chimeChoice(cfg.soundChoice) || cfg.soundChoice === 'adhan-damascus' ||
      (cfg.soundChoice === 'adhan-abu-bakr' ? nativeStatus.fajrAdhanReady : nativeStatus.regularAdhanReady);
    const canTest = nativeStatus.notifications && nativeStatus.exact && wake.notifications &&
      nativeStatus.alarmVolumeOn !== false && cfg.soundVolume > 0 && soundChosen && soundAvailable;
    const pending = nativeStatus.testAt > Date.now() && !nativeStatus.error;
    $('testWake').disabled = !canTest || pending || !!wake.playback;
    $('pauseWake').hidden = wake.playback !== 'ringing';
    const status = $('wakeStatus');
    if (wake.playback === 'paused') status.textContent = 'Paused for 30 seconds.';
    else if (wake.playback) status.textContent = wake.playback === 'ringing' ? 'Wake alarm is ringing.' : 'Starting wake alarm…';
    else if (pending && wake.testPending) status.textContent = wake.fullScreen === false || wake.popOnScreen === false ?
      'Wake alarm test scheduled. Look for Stop in the notification.' :
      'Wake alarm test scheduled. Lock your phone to test the full-screen alarm.';
    else if (!nativeStatus.notifications || !nativeStatus.exact) status.textContent = 'Allow notifications and exact alarms above.';
    else if (!wake.notifications) status.textContent = 'Turn on Wake me notifications in Android.';
    else if (!nativeStatus.alarmVolumeOn) status.textContent = 'Turn up Alarms in Android’s volume controls.';
    else if (cfg.soundVolume === 0) status.textContent = 'Turn up the sound level above to hear the alarm.';
    else if (!soundChosen) status.textContent = 'Choose an adhan or chime above for the wake alarm.';
    else if (!soundAvailable) status.textContent = 'The wake alarm sound is waiting to download.';
    else if (!wake.nextFajr && !wake.nextIsha && (wake.fajr || wake.isha)) status.textContent = 'Waiting for prayer times for your location.';
    else status.textContent = '';
    $('wakeNotificationSettings').hidden = !nativeStatus.notifications || (wake.notifications && wake.popOnScreen !== false);
    const screenStatus = $('wakeScreenStatus');
    screenStatus.hidden = !nativeStatus.notifications || wake.popOnScreen !== false;
    screenStatus.textContent = 'Allow Wake me to pop up on your screen in Android notification settings.';
  }

  function saveWakeSettings() {
    native?.send('saveWakeSettings', {
      fajr:$('wakeFajr').checked, isha:$('wakeIsha').checked,
      fajrLead:Number($('wakeFajrLead').value), ishaLead:Number($('wakeIshaLead').value)
    });
  }
  for (const input of wakeInputs) input.addEventListener('change', saveWakeSettings);
  $('testWake').addEventListener('click', () => native?.send('testWake', {
    soundChoice:cfg.soundChoice, volume:Math.round(cfg.soundVolume)
  }));
  $('pauseWake').addEventListener('click', () => native?.send('pauseWake'));
  $('wakeNotificationSettings').addEventListener('click', () => native?.send('alertSettings', { alert:'wake' }));
  function renderPlaybackControls() {
    const wake = nativeStatus?.wake?.playback;
    const chime = nativeStatus?.chimePlaying;
    const controls = $('androidPlayback');
    controls.hidden = !wake && !nativeStatus?.adhanPlaying;
    if (controls.hidden) return;
    $('openAlarm').hidden = !nativeStatus?.alarmScreenActive;
    const label = wake === 'paused' ? 'Paused for 30 seconds.' :
      wake ? 'Wake alarm is active.' : chime ? 'Prayer sound is playing.' : 'Adhan is playing.';
    if ($('playbackLabel').textContent !== translate(label)) $('playbackLabel').textContent = translate(label);
    $('stopAndroidSound').textContent = translate(wake ? 'Stop wake alarm' : chime ? 'Stop prayer sound' : 'Stop adhan');
  }
  $('openAlarm').addEventListener('click', () => native?.send('openAlarm'));
  $('stopAndroidSound').addEventListener('click', () => native?.send(nativeStatus?.wake?.playback ? 'stopWake' : 'stopAdhan'));

  function androidAlertStatus() {
    if (!nativeStatus) return 'Checking notification access…';
    if (nativeStatus.error) return 'Could not schedule alerts. Try reopening Salah.';
    if (!nativeStatus.notifications || !nativeStatus.exact) return 'Grant access for alerts when Salah is closed.';
    if (nativeStatus.testAt > Date.now()) return 'Test alert scheduled. You can lock your phone.';
    const { place, nextAt, through, waitingProvider } = nativeStatus;
    if (!place) return 'Use your location on the Today screen to schedule prayer alerts.';
    if (!nextAt) return waitingProvider ? 'Waiting for AlAdhan times.' : 'Waiting for usable prayer times.';
    const clock = new Intl.DateTimeFormat(uiLocale, {
      timeZone:place.timeZone, hour:'numeric', minute:'2-digit', hourCycle:'h12'
    });
    const day = through && dateAtNoonUTC(through).toLocaleDateString(uiLocale, {
      timeZone:'UTC', day:'numeric', month:'short'
    });
    const next = translate('Next {time} · {place}', { time:clock.format(nextAt), place:displayLocation(place) });
    return next + (day ? ' · ' + translate('through {date}', { date:day }) : '') +
      (waitingProvider ? ' · ' + translate('waiting for AlAdhan') : '');
  }

  function refreshDeliveredAlerts(days) {
    try {
      for (const id of JSON.parse(localStorage.getItem(deliveredAlertsKey) || '[]')) deliveredAlerts.add(id);
    } catch {}
    deliveredAlerts = new Set([...deliveredAlerts].filter(id => typeof id === 'string' && days.includes(id.slice(0, 10))));
  }
  function markDelivered(alerts) {
    for (const alert of alerts) deliveredAlerts.add(alert.id);
    try { localStorage.setItem(deliveredAlertsKey, JSON.stringify([...deliveredAlerts])); } catch {}
  }
  function showReminder(message) {
    const toast = $('reminderToast');
    clearTimeout(toastTimer);
    toast.hidden = false;
    $('reminderMessage').textContent = message;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 30000);
  }
  $('dismissReminder').addEventListener('click', () => {
    $('reminderToast').hidden = true;
    if (repeatTimer !== null) stopSound();
  });
  const canUseFallback = (key, place) => !navigator.onLine || failedOnline.has(cacheId('moonsighting', key, place));
  function collectPrayerAlerts(days, place = currentPlace) {
    return SalahAlerts.collect(days, {
      getDay:key => getActiveDay(key, place), allowFallback:key => canUseFallback(key, place),
      prayers, config:cfg, timetable:SalahTimetable
    });
  }
  function syncAndroidPlan(now) {
    const place = scheduledPlace;
    if (!nativeReady || !place || !cfg.useDeviceLocation) return;
    const { activeSource, ishaLimit, method, highLatRule, reminderEnabled, reminderLead, soundChoice } = cfg;
    const [fajrAngle, ishaAngle] = anglePair();
    const wireSource=activeSource==='hybrid-red'?'tayba':activeSource;
    const settings = { activeSource:wireSource, ...(activeSource==='hybrid-red'?{calculationSource:activeSource}:{}), timeFormat:'12', ishaLimit, method, fajrAngle, ishaAngle, highLatRule,
      reminderEnabled, reminderLead, soundChoice, repeatChime:cfg.soundRepeat, mute:cfg.soundVolume === 0 };
    const online = activeSource === 'moonsighting', providerMode=online||activeSource==='hybrid-red';
    const today = dateParts(new Date(now), place.timeZone);
    const days = Array.from({ length:online ? 3 : 15 }, (_, i) => dayShift(today, i - 1));
    const provider = providerMode ? [...days, dayShift(today, 2)].map(key => {
      const cached = readCached('moonsighting', key, place);
      return cached?.retrievedAt || (canUseFallback(key, place) ? 'fallback' : 'pending');
    }) : [];
    const signature = JSON.stringify([place, settings, today, provider, cfg.language]);
    if (signature === lastPlanSignature) return;
    lastPlanSignature = signature;
    const events = collectPrayerAlerts(days, place).filter(alert => alert.until > now && alert.kind!=='end')
      .map(alert => {const e=SalahAlerts.androidEvent(alert,cfg);
        return activeSource==='hybrid-red'?{...e,source:wireSource,calculationSource:activeSource}:e;});
    const widgetDays = days.flatMap(key => {
      const day = getActiveDay(key, place);
      if (!day.valid) return [];
      return [{
        date:key,
        times:names.map(prayer => +day[prayer.key] || 0),
        estimated:names.map(prayer => !!day.sourceFallback || isEstimated(day, prayer.key)),
        ishaEnd:ishaHasWindow(day) ? +ishaDeadline(day) : 0,
        sunset:+(day.trueSunset || day.maghrib) || 0,
        hijri:SalahHijri.label(key, cfg.language),
        nextHijri:SalahHijri.label(dayShift(key, 1), cfg.language)
      }];
    });
    const waitingProvider = online && provider.slice(1).includes('pending');
    diagnosticEvent('alarms-plan-sent');
    native.send('replacePlan', { place, settings, events, widgetDays, widgetPlace:displayLocation(place), waitingProvider, generatedAt:now });
  }
  function describePrayerAlert(alert, now) {
    const { kind, event, target, day } = alert;
    const estimated = kind === 'third' ? day.nightEstimated : event.estimated;
    const time = fmt(new Date(target)) + (estimated ? ' (' + translate('estimate') + ')' : '') + (day.sourceFallback ? ' · ' + translate('local calculation') : '');
    const ahead = Math.ceil((target - now) / minute);
    const minutes = ahead + (ahead === 1 ? ' minute' : ' minutes');
    if (kind==='end') {
      const title=alert.selectedThird?translate('Your selected Isha time ends in {minutes} min',{minutes:ahead}):event.key==='isha'?translate('Isha’s regular time ends in {minutes} min',{minutes:ahead}):
        event.key==='asr'?translate('Asr: sunset in {minutes} min',{minutes:ahead}):
        translate('{prayer} ends in {minutes} min',{prayer:translate(event.en),minutes:ahead});
      const body=alert.before?translate('Next: {prayer} at {time}',{prayer:translate(alert.before.event.en),time:fmt(new Date(alert.before.target))}):time;
      return {title,body,message:title+' · '+body};
    }
    if (kind === 'third') {
      let title, body;
      if (!day.isha || day.ishaOverlapsFajr) {
        title = 'Isha time unavailable';
        body = 'Check your prayer timetable for tonight.';
      } else if (cfg.ishaLimit === 'third') {
        title = 'Isha time ends in ' + minutes;
        body = +day.isha >= target ? 'Calculated Isha is at ' + fmt(day.isha) + ' · end time at ' + time + '.' :
          'Your selected end time is ' + time + '.';
      } else if (+day.isha > target) {
        title = 'Isha begins later tonight';
        body = 'Calculated Isha is at ' + fmt(day.isha) + ' · night marker at ' + time + '.';
      } else if (+day.isha === target) {
        title = 'Isha in ' + minutes;
        body = time;
      } else {
        title = 'Preferred time for Isha in ' + minutes;
        body = 'From ' + time + ' if you’re able to delay Isha.';
      }
      return { title, body, message:title + ' · ' + body };
    }
    return kind === 'before' ?
      { title:event.en + ' in ' + minutes, body:time, message:event.en + ' at ' + time + ' · ' + minutes + ' away' } :
      { title:event.en + ' begins', body:time, message:event.en + ' · ' + time };
  }
  async function deliverPrayerAlerts(alerts, now) {
    markDelivered(alerts.flatMap(a=>a.before?[a,a.before]:[a]));
    const messages = alerts.map(alert => describePrayerAlert(alert, now));
    showReminder(messages.map(message => translate(message.message)).join('\n'));
    const place = currentPlace;
    const stillDue = alert => !document.hidden && currentPlace === place && Date.now() >= alert.at && Date.now() < alert.until;
    const soundAlert = alerts.find(alert => alert.kind === 'start') ||
      alerts.find(alert => SalahAlerts.isIshaReminderDuringPrayer(alert, now));
    if (native) {
      const ids=alerts.filter(a=>a.kind!=='end').map(a=>a.id);
      if(ids.length)native.send('markAlerts',{ids});
    }
    const played = soundAlert && cfg.soundChoice !== 'off' && cfg.soundVolume > 0 &&
      await playSound(prayerSound(soundAlert.event?.key || 'isha'), false, () => stillDue(soundAlert));
    if (native) {
      if (!played && cfg.soundVolume > 0 && alerts.some(alert => alert.kind !== 'start' && stillDue(alert)))
        audio.chime(reminderNotes);
      return;
    }
    const shown = await Promise.all(alerts.map((alert, i) => {
      const { title, body } = messages[i];
      const silent = cfg.soundVolume === 0 || !!played || (alert.kind === 'start' && cfg.soundChoice === 'off');
      if (isIOS && cfg.iosUseScriptable && (alert.kind==='start'||alert.kind==='before'||alert.kind==='end')) return true;
      return showPhoneNotification(title, body, 'salah-reminder:' + alert.id, silent, () => stillDue(alert));
    }));
    if (!played && cfg.soundVolume > 0 && alerts.some((alert, i) => alert.kind !== 'start' && !shown[i] && stillDue(alert)))
      audio.chime(reminderNotes);
  }
  function prayerSound(prayer) {
    return cfg.soundChoice === 'adhan-abu-bakr' && prayer !== 'fajr' ? 'adhan-fajr-abu-bakr' : cfg.soundChoice;
  }
  function updateAndroidForegroundAudio() {
    if (!nativeReady) return;
    const choice = cfg.soundChoice;
    const soundAvailable = choice === 'custom' ? !!savedSound :
      chimeChoice(choice) || (recordings.has(choice) && recordings.has(prayerSound('asr')));
    const ready = !!(currentPlace && !document.hidden && nativeVisible && cfg.soundVolume > 0 &&
      audio.ready() && soundAvailable);
    const placeId = ready ? [currentPlace.lat, currentPlace.lng].join(':') : '';
    if (placeId === lastForegroundAudio) return;
    lastForegroundAudio = placeId;
    native.send('foregroundAudio', { ready, lat:currentPlace?.lat, lng:currentPlace?.lng });
  }
  $('endReminderEnabled').checked=cfg.endReminderEnabled;
  $('endReminderEnabled').addEventListener('change',()=>{cfg.endReminderEnabled=$('endReminderEnabled').checked;store();checkPrayerReminders();});
  $('reminderLead').value = String(cfg.reminderLead);
  $('reminderLead').disabled = !cfg.reminderEnabled;
  $('reminderEnabled').checked = cfg.reminderEnabled;
  $('reminderLead').addEventListener('change', () => {
    cfg.reminderLead = Number($('reminderLead').value);
    store();
    checkPrayerReminders();
  });
  $('reminderEnabled').addEventListener('change', () => {
    cfg.reminderEnabled = $('reminderEnabled').checked;
    $('reminderLead').disabled = !cfg.reminderEnabled;
    store();
    checkPrayerReminders();
  });

  function checkPrayerReminders() {
    clearTimeout(reminderTimer);
    if (document.hidden || !nativeVisible) return;
    let endOnly=false;
    if (native) {
      syncAndroidPlan(Date.now());
      updateAndroidForegroundAudio();
      endOnly=!nativeStatus || (nativeStatus.notifications && nativeStatus.exact && !nativeStatus.error);
    }
    if (!currentPlace) return;
    const now = Date.now(), today = todayKey();
    const days = [dayShift(today, -1), today, dayShift(today, 1)];
    refreshDeliveredAlerts(days);
    const pending=collectPrayerAlerts(days).filter(a=>a.until>now && !deliveredAlerts.has(a.id) && (!endOnly||a.kind==='end') && !(a.kind==='third' && cfg.ishaLimit==='third' && cfg.endReminderEnabled && a.day.isha && a.target-15*minute>=+a.day.isha));
    const alerts=(endOnly?pending:SalahAlerts.forDisplay(pending))
      .sort((a, b) => a.at - b.at);
    const due = alerts.filter(alert => alert.at <= now);
    if (due.length) void deliverPrayerAlerts(due, now);
    const next = alerts.find(alert => alert.at > now);
    if (next) reminderTimer = setTimeout(checkPrayerReminders, next.at - Date.now());
  }

  const norm360=x=>(x%360+360)%360;
  const compassPoints = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  const compassDirectionNames = ['N','North-north-east','North-east','East-north-east','E','East-south-east',
    'South-east','South-south-east','S','South-south-west','South-west','West-south-west','W','West-north-west','North-west','North-north-west'];
  const compassLetters = ['compassNorth', 'compassEast', 'compassSouth', 'compassWest'];
  // Android's prayer-audio slider must not silence the separate Compass feedback
  // setting. The device media volume still controls the actual output.
  const compassAudio = SalahAudio.create(100);
  const alignmentLimit = 2;
  const nearFeedbackLimit = 5.5;
  const tooth = [[1700, 0, .018, .19, .0015]];
  const twoTeeth = [...tooth, [1420, .026, .015, .14, .0015]];
  const nearNote = [[580, 0, .14, .105]];
  const { signedTurn, qiblaGeodesic, androidHeadingTimeout } = SalahCompass;
  const webHeading = native ? null : SalahCompass.createWebHeadingAdapter();
  const guidanceNotice = SalahCompass.createGuidanceNotice();
  const webArrival = native ? null : SalahCompass.createAndroidArrivalCue(alignmentLimit);
  const webMark = native ? null : SalahCompass.createAlignmentIndicator(alignmentLimit);
  const webNear = native ? null : SalahCompass.createAlignmentCue(nearFeedbackLimit,1.5,1100,100);
  const webGuide = native ? null : SalahCompass.createTurnDetents(190);
  const androidHeading = native ? SalahCompass.createAndroidHeadingGate() : null;
  // The visible indicator already waits for a settled reading. Play the
  // separate lock cue on the same qualified frame, not a second timer later.
  const androidAlignment = native ? SalahCompass.createAndroidArrivalCue(alignmentLimit) : null;
  const androidAlignmentMark = native ? SalahCompass.createAlignmentIndicator(alignmentLimit) : null;
  const androidGuide = native ? SalahCompass.createTurnDetents() : null;
  const androidNear = native ? SalahCompass.createAlignmentCue(nearFeedbackLimit, 1.5, 1000, 85) : null;
  let guideHold = -Infinity;
  let pulseUntil = -Infinity, compassFocused = !native;
  let androidQiblaVisit = false;
  // Android starts on entry. Keep the web button for browsers that require a
  // user gesture to grant orientation access (including iOS Safari).
  if (native) $('startCompass').hidden = true;
  let compassReading = null, magneticVariation = null, magneticField = null;
  let lastQiblaPlace, qiblaTarget;
  let qiblaCompassOn = false, compassStarting = false, compassRun = 0;
  let qiblaCheck = null, qiblaCheckTimer, qiblaCheckResult = null, qiblaCopyTimer, qiblaCopyAttempt = 0;
  let compassAudioReady = null, compassFailure = '';
  let variationPromise = null, variationKey = '', variationFailed = false;
  let headingTimer = null;
  let calibrationTimer = null, calibrationSince = null;
  let headingExpired = false, lastQiblaReference, webPermission = 'unset';
  const needsWebPermission = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  let lastCompassRotation = 0, compassPortrait = true, portraitReadyAt = 0;
  let audioRequested = false;
  function syncWebSoundControl() {
    if (native) return;
    $('qiblaEnableSound').hidden = !cfg.qiblaSound || $('qiblaPanel').hidden || compassAudio.ready();
    $('qiblaEnableSound').dataset.attempted = String(audioRequested);
  }

  function unlockWebCompassSound() {
    if (native || !cfg.qiblaSound || document.hidden || $('qiblaPanel').hidden) return;
    audioRequested = true;
    const run = compassRun;
    compassAudioReady = compassAudio.unlock().then(ok => {
      if (run === compassRun) syncWebSoundControl();
      return ok;
    });
    syncWebSoundControl();
  }

  function playCompassChime(notes) {
    if (!cfg.qiblaSound || (native && !compassFocused) || document.hidden || $('qiblaPanel').hidden) return false;
    // Never schedule an old direction cue after a permission prompt.
    return compassAudio.chime(notes);
  }

  function compassPoint(degrees, radius) {
    const angle = degrees * Math.PI / 180;
    return [160 + radius * Math.sin(angle), 160 - radius * Math.cos(angle)];
  }
  function pointText(degrees, radius) {
    return compassPoint(degrees, radius).map(value => value.toFixed(1)).join(' ');
  }
  $('compassTicks').innerHTML = Array.from({length:60}, (_, i) => {
    const major = i % 5 === 0;
    const cardinal = i % 15 === 0;
    return '<path class="compass-tick' + (cardinal ? ' cardinal' : major ? ' major' : '') +
      '" d="M' + pointText(i * 6, cardinal ? 127 : major ? 133 : 138) + ' L' + pointText(i * 6, 144) + '"/>';
  }).join('');

  function resetMagneticCorrection() {
    variationKey = '';
    magneticVariation = null;
    magneticField = null;
    variationFailed = false;
    if (native && qiblaCompassOn) dropAndroidHeading('checking');
  }

  function renderQiblaReference(target) {
    const reference = currentPlace ? [currentPlace.lat, currentPlace.lng, currentPlace.location, magneticVariation].join(':') : '';
    if (reference === lastQiblaReference) return;
    lastQiblaReference = reference;
    $('qiblaBearing').textContent = target ? target.bearing.toFixed(1) + '°' : '—';
    $('qiblaCardinal').textContent = target ? translate((isArabic ? compassDirectionNames : compassPoints)[Math.round(target.bearing / 22.5) % 16]) : '';
    $('qiblaMagneticBearing').textContent = target && Number.isFinite(magneticVariation)
      ? norm360(target.bearing - magneticVariation).toFixed(1) + '°' : '—';
    $('qiblaDistance').textContent = target ? Math.round(target.km).toLocaleString(uiLocale) + ' km' : '—';
    $('qiblaPosition').textContent = displayLocation(currentPlace);
  }

  function syncCompassHelp(uncertain) {
    const details = $('qiblaCalibration');
    if (!qiblaCompassOn || !uncertain) {
      clearTimeout(calibrationTimer);
      calibrationTimer = calibrationSince = null;
      if (!qiblaCompassOn) details.open = false;
      details.hidden = !details.open;
      return;
    }
    const now = performance.now();
    calibrationSince ??= now;
    const remaining = 1850 - (now - calibrationSince);
    if (remaining <= 0 || details.open) {
      details.hidden = false;
    } else if (calibrationTimer === null) {
      calibrationTimer = setTimeout(() => {
        calibrationTimer = null;
        renderQibla();
      }, Math.ceil(remaining));
    }
  }

  function renderQibla(afterHeading = false) {
    if (lastQiblaPlace !== currentPlace) {
      lastQiblaPlace = currentPlace;
      qiblaTarget = currentPlace && qiblaGeodesic(currentPlace.lat, currentPlace.lng);
    }
    renderQiblaReference(qiblaTarget);
    if (!qiblaTarget) {
      $('qiblaTurnAngle').textContent = '—';
      androidAlignment?.reset();
      androidAlignmentMark?.reset();
      androidGuide?.reset();
      androidNear?.reset();
      if (native) stopAndroidCues();
      return;
    }
    const heading = compassReading?.heading;
    const accuracy = compassReading?.accuracy;
    const knownAccuracy = Number.isFinite(accuracy) && accuracy >= 0;
    const canConfirmAlignment = compassReading?.confirmed === true;
    const correction = Number.isFinite(magneticVariation);
    // Browser implementations of absolute orientation disagree about their
    // north frame. Keep their midpoint in the display and no verified lock.
    const northCorrection = !native && compassReading?.northFrame === 'unknown'
      ? magneticVariation / 2 : magneticVariation;
    const validHeading = Number.isFinite(heading);
    const nativeFresh = !native || (compassFocused && !document.hidden &&
      performance.now() - compassReading?.arrival <= androidHeadingTimeout);
    const live = qiblaCompassOn && validHeading && correction && nativeFresh;
    const waitingForHeading = (qiblaCompassOn || compassStarting) && !live;
    if (live) lastCompassRotation = norm360(heading + northCorrection);
    const rotation = (native ? live : qiblaCompassOn) ? lastCompassRotation : 0;
    const direction = signedTurn(rotation, qiblaTarget.bearing);
    const difference = Math.abs(direction);
    const near = difference <= 15;
    // Round close readings up so the display agrees with the green threshold.
    const angle = near ? Math.ceil((difference - 1e-9) * 10) / 10 : Math.round(difference);
    const inRange = difference <= alignmentLimit + 1e-9;
    const nearby = live && difference <= nearFeedbackLimit + 1e-9;
    const rawDifference = Number.isFinite(compassReading?.rawHeading) && correction
      ? Math.abs(signedTurn(norm360(compassReading.rawHeading + northCorrection), qiblaTarget.bearing)) : difference;
    const centerDifference = native && live && Number.isFinite(compassReading.center)
      ? Math.abs(signedTurn(norm360(compassReading.center + magneticVariation), qiblaTarget.bearing)) : difference;
    const platformDifference = native && live && Number.isFinite(compassReading.platformHeading)
      ? Math.abs(signedTurn(compassReading.platformHeading, qiblaTarget.bearing)) : 0;
    const fusedDistance = compassReading?.checkedBy === 'fused' ?
      SalahCompass.fusedAlignmentDistance(compassReading.fusedAsTrue, compassReading.fusedAsMagnetic,
        compassReading.fusedError, qiblaTarget.bearing) : null;
    const webError = !native && canConfirmAlignment && knownAccuracy ? accuracy : 0;
    const steadyDistance = fusedDistance ?? (Math.max(difference, centerDifference, platformDifference) + webError);
    const confirmRawDistance = fusedDistance ?? rawDifference;
    const aligned = native ? androidAlignmentMark.check(compassReading?.time, steadyDistance,
      live && canConfirmAlignment, compassReading?.steady, compassReading?.moving,
      compassReading?.alignmentReady === true,confirmRawDistance) :
      webMark.check(compassReading?.time, steadyDistance, live && canConfirmAlignment,
        compassReading?.steady, false, compassReading?.alignmentReady, confirmRawDistance);

    if (afterHeading === true && qiblaCheck) qiblaCheck.picture({
      correction:correction ? 'ready' : variationFailed ? 'unavailable' : 'pending',
      live, pointerWithin:live && inRange,
      rawWithin:live && Number.isFinite(compassReading?.rawHeading) && rawDifference <= alignmentLimit + 1e-9,
      centerWithin:live && Number.isFinite(compassReading?.center) && centerDifference <= alignmentLimit + 1e-9,
      steady:compassReading?.steady === true, moving:compassReading?.moving === true,
      confirmed:canConfirmAlignment, ready:compassReading?.alignmentReady === true,
      exactRange:live && Math.max(steadyDistance,confirmRawDistance) <= alignmentLimit + 1e-9,
      wasLatched:androidAlignment.latched(), confidenceWhy:compassReading?.confidenceWhy, green:aligned
    });
    const turn = direction < 0 ? 'left' : 'right';
    const reason = compassReading?.reason || '';
    const jumped = qiblaCompassOn && (native ? reason === 'jump' : !!compassReading?.jumped);
    const permissionNeeded = !native && needsWebPermission() && webPermission !== 'granted';
    const note = guidanceNotice.read(performance.now(), compassFailure ? 'reference' :
      permissionNeeded && !compassStarting ? 'permission' :
      qiblaCompassOn && (reason === 'tilt' || reason === 'posture' || (compassReading?.levelKnown && compassReading.flatForAlignment === false)) ? 'posture' :
      qiblaCompassOn && live && !canConfirmAlignment ? 'uncertain' :
      qiblaCompassOn && !live && (headingExpired || jumped || !compassFocused || reason) ? 'waiting' : '');

    let state = 'reference', cue = '', mark = '', help = '';
    if (compassFailure) {
      state = 'weak'; cue = 'Compass unavailable'; mark = '!';
      help = compassFailure;
    } else if (note === 'permission') {
      state = 'waiting'; cue = 'Allow compass access'; mark = '…';
      help = 'The true bearing is available below.';
    } else if (!live && (qiblaCompassOn || compassStarting)) {
      state = 'waiting'; mark = '…';
      cue = correction || !variationFailed ? 'Finding your heading' : 'Compass direction unavailable';
      help = note === 'posture' ? 'Hold your phone with the screen facing up.' :
        note === 'waiting' || variationFailed ? 'The true bearing is available below.' : '';
    } else if (live) {
      const approxAligned = inRange && !aligned;
      state = aligned ? 'aligned' : nearby ? 'close' : 'turn';
      cue = aligned ? 'Heading aligned' + ' · ' + angle + '° off' :
        approxAligned ? 'Approximate alignment' :
        nearby ? 'Near the Qibla' + ' · ' + angle + '° off' : 'Turn ' + turn + ' ' + angle + '°';
      mark = aligned ? '✓' : approxAligned ? '≈' : nearby ? '•' : direction < 0 ? '↶' : '↷';
      help = note === 'posture' ? 'Hold your phone with the screen facing up.' :
        note === 'uncertain' ? 'Compass direction is estimated. You can use the true bearing below.' : '';
    }

    const dial = $('qiblaDial'), status = $('qiblaAligned');
    dial.classList.toggle('live', live);
    dial.classList.toggle('aligned', aligned);
    dial.classList.toggle('waiting-for-heading', waitingForHeading);
    dial.classList.toggle('estimated', live && !canConfirmAlignment);
    dial.dataset.state = status.dataset.state = state;
    status.hidden = !cue;
    $('qiblaCueMark').textContent = mark;
    if ($('qiblaCue').textContent !== translate(cue)) $('qiblaCue').textContent = translate(cue);
    if ($('qiblaAccuracy').textContent !== translate(help)) $('qiblaAccuracy').textContent = translate(help);
    $('qiblaAccuracy').hidden = !help;
    if (native) syncCompassHelp(compassFocused && !canConfirmAlignment && (correction || !variationFailed));
    const angleText = waitingForHeading || (live && inRange && !aligned) ? '—' :
      (live ? angle : qiblaTarget.bearing.toFixed(1)) + '°';
    if ($('qiblaTurnAngle').textContent !== angleText) $('qiblaTurnAngle').textContent = angleText;
    $('qiblaTurnLabel').textContent = live ? (inRange ? 'From Qibla' : 'Turn ' + turn) :
      waitingForHeading ? 'Compass is settling' : 'From true north';
    if (!native) {
      $('startCompass').hidden = !permissionNeeded || compassStarting;
      $('startCompass').textContent = translate(webPermission === 'denied' ? 'Try compass access again' : 'Allow compass access');
      syncWebSoundControl();
    }
    $('qiblaPrecisionRow').hidden = native ? !live || !['reported','platform','fused'].includes(compassReading?.checkedBy) || !knownAccuracy :
      !compassReading || compassReading.tilted || compassReading.interfered || jumped || (!knownAccuracy && validHeading);
    $('qiblaPrecision').textContent = accuracy < 0 ? 'Uncalibrated' : knownAccuracy ?
      '±' + Math.ceil(accuracy) + '°' : 'Unavailable';
    $('compassTicks').setAttribute('transform', 'rotate(' + -rotation + ' 160 160)');
    for (const [i, id] of compassLetters.entries()) {
      const [x, y] = compassPoint(i * 90 - rotation, 120);
      $(id).setAttribute('x', x.toFixed(1));
      $(id).setAttribute('y', y.toFixed(1));
    }
    const radius = 97;
    const target = pointText(direction, radius);
    $('qiblaMarker').setAttribute('transform', 'translate(' + target + ')');
    $('qiblaArc').setAttribute('d', difference > alignmentLimit + 1e-9
      ? 'M160 ' + (160 - radius) + ' A' + radius + ' ' + radius + ' 0 0 ' + (direction < 0 ? 0 : 1) + ' ' + target : '');

    const feedbackActive = live && !$('qiblaPanel').hidden && !document.hidden && (!native || compassFocused);
    if (native) {
      const sample = compassReading;
      const usable = feedbackActive && sample?.portrait && Number.isFinite(sample?.rawHeading);
      const checkedDistance = usable ? steadyDistance : null;
      const arrived = androidAlignment.check(sample?.time, checkedDistance, usable ? confirmRawDistance : null,
        usable && canConfirmAlignment, usable && aligned && sample.steady && sample.alignmentReady, cfg.qiblaSound);
      const close = androidNear.check(sample?.time, checkedDistance !== null && checkedDistance > alignmentLimit
        ? checkedDistance : null, usable && canConfirmAlignment && (sample.checkedBy === 'reported' || sample.steady));
      if (!usable || !cfg.qiblaSound) {
        stopAndroidCues();
        return;
      }
      // Latching an exact arrival must not silence the ordinary turn taps
      // once a live heading has clearly moved away.
      const guideAway = !androidAlignment.latched() ||
        Math.min(checkedDistance,rawDifference) > alignmentLimit + 1;
      let guideTeeth;
      if (arrived) {
        androidGuide.reset();
        if (arrived === 'arrival') playCompassChime(alignmentNotes);
        // Keep the cancellation/overlap windows in sync with CompassPulse.
        pulseUntil = performance.now() + 288;
        guideHold = sample.time + 305;
        qiblaCheck?.feedback('exact-requests');
        native.send('alignmentHaptic', { run:compassRun, time:sample.time, checkedBy:sample.checkedBy });
      } else if (close && !inRange && !androidAlignment.latched()) {
        androidGuide.reset();
        playCompassChime(nearNote);
        pulseUntil = performance.now() + 72;
        guideHold = sample.time + 180;
        qiblaCheck?.feedback('near-requests');
        native.send('compassNear', { run:compassRun, time:sample.time, distance:checkedDistance, checkedBy:sample.checkedBy });
      } else if ((guideTeeth = androidGuide.check(sample.time, sample.fusedEstimate ? sample.heading : sample.rawHeading,
        sample.fusedEstimate ? difference : rawDifference,
        sample.time >= guideHold && guideAway && rawDifference > alignmentLimit, sample.speed))) {
        // At brisk speed two short teeth are audible; haptics get one clean tap
        // so a slow actuator cannot turn it into a continuous buzz.
        compassAudio.chime(guideTeeth === 2 ? twoTeeth : tooth);
        pulseUntil = performance.now() + 23;
        qiblaCheck?.feedback('turn-requests');
        native.send('compassGuide', { run:compassRun, time:sample.time, distance:rawDifference });
      }
      return;
    }
    if (!feedbackActive || !cfg.qiblaSound || !compassAudio.ready()) {
      webGuide.reset();
      return;
    }
    const sample = compassReading, stamp = sample.time;
    const arrived = webArrival.check(stamp,steadyDistance,confirmRawDistance,canConfirmAlignment,
      aligned && sample.steady && sample.alignmentReady,true);
    const nearbyCue = webNear.check(stamp,steadyDistance > alignmentLimit ? steadyDistance : null, sample.steady);
    if (arrived === 'arrival') {
      webGuide.reset();
      playCompassChime(alignmentNotes);
    } else if (nearbyCue && !inRange && !webArrival.latched()) {
      webGuide.reset();
      playCompassChime(nearNote);
    } else {
      const detents = webGuide.check(stamp,sample.rawHeading,rawDifference,
        (!webArrival.latched() || Math.min(steadyDistance,rawDifference) > alignmentLimit+1) &&
          rawDifference > alignmentLimit,sample.speed);
      if (detents) playCompassChime(detents === 2 ? twoTeeth : tooth);
    }
  }

  async function loadVariation() {
    if (!currentPlace) return;
    const now = new Date();
    const { lat, lng } = currentPlace;
    const key = [lat, lng, now.getUTCFullYear(), now.getUTCMonth()].join(':');
    if (variationKey === key) return variationPromise;
    variationKey = key;
    variationFailed = false;
    variationPromise = (async () => {
      try {
        const model = await import('./vendor/magvar/magvar.mjs');
        if (now.getUTCFullYear() < model.MODEL_EPOCH || now.getUTCFullYear() >= model.MODEL_VALID_UNTIL) throw Error('Model date');
        const field = model.magneticField(lat, lng, 0, now);
        if (!Number.isFinite(field.declination) || Math.abs(field.declination) > 180 ||
            !Number.isFinite(field.f) || field.f <= 0) throw Error('Model value');
        if (variationKey === key) {
          magneticVariation = field.declination;
          magneticField = { strength:field.f / 1000, dip:field.inclination, declination:field.declination };
        }
      } catch {
        if (variationKey === key) {
          magneticVariation = null;
          magneticField = null;
          variationFailed = true;
          variationKey = '';
        }
      }
    })();
    return variationPromise;
  }

  function portraitScreen() {
    return [window.orientation, window.screen.orientation?.angle].every(angle =>
      !Number.isFinite(angle) || norm360(angle) === 0);
  }

  function checkScreenOrientation(now) {
    const portrait = portraitScreen();
    if (compassPortrait !== portrait) {
      compassPortrait = portrait;
      portraitReadyAt = now + 250;
      webHeading.reset();
      compassReading = { portrait, tilted:true };
      renderQibla();
    }
    return portrait;
  }

  function screenOrientationHandler() { checkScreenOrientation(performance.now()); }

  function motionHandler(event) {
    const now = performance.now();
    if (!document.hidden && compassPortrait && now >= portraitReadyAt && !compassReading?.tilted) {
      webHeading.recordRotation(event.rotationRate?.alpha, now);
    }
  }

  function orientationHandler(event) {
    if (!qiblaCompassOn || document.hidden || $('qiblaPanel').hidden) return;
    const now = performance.now();
    const portrait = checkScreenOrientation(now);
    if (now < portraitReadyAt) return;
    const sample = webHeading.read(event, now, portrait);
    if (!sample) return;
    compassReading = sample;
    headingExpired = false;
    clearTimeout(headingTimer);
    const run = compassRun;
    headingTimer = setTimeout(() => {
      if (run !== compassRun || !qiblaCompassOn) return;
      headingExpired = true;
      compassReading = { reason:'stale',portrait };
      webHeading.reset(); webMark.reset(); webGuide.reset(); compassAudio.stop();
      renderQibla();
    }, 1400);
    renderQibla();
  }

  let nativeCompassRotation;

  function stopAndroidCues() {
    androidAlignment.cancelRetry();
    androidGuide.reset();
    guideHold = -Infinity;
    if (performance.now() < pulseUntil) native.send('cancelCompassPulse');
    pulseUntil = -Infinity;
    compassAudio.stop();
  }

  function dropAndroidHeading(reason, portrait) {
    if (reason === 'stale') qiblaCheck?.reason('stale');
    qiblaCheck?.interruption('reading');
    androidHeading.pause(reason === 'invalid' ? 160 : 0);
    stopAndroidCues();
    compassReading = { reason, portrait };
    renderQibla();
  }

  function readAndroidCompass(sample) {
    if (sample.run !== compassRun || !qiblaCompassOn || !compassFocused ||
        document.hidden || $('qiblaPanel').hidden) return;
    qiblaCheck?.packet(sample);
    if (sample.status === 'missing') {
      failCompass('This phone gives no compass heading. Use the bearing below.');
      return;
    }
    if (sample.status === 'quality') {
      const rotationOnly = sample.input === 'rotation' && sample.noContact !== true;
      androidHeading.unconfirm(sample.input, sample.noContact === true);
      if (compassReading?.confirmed && !(rotationOnly && compassReading.checkedBy === 'magnetic')) {
        qiblaCheck?.interruption('confidence','advice');
        stopAndroidCues();
        compassReading = { ...compassReading, confirmed:false };
        renderQibla();
      }
      return;
    }
    if (sample.status === 'invalid') {
      dropAndroidHeading('invalid');
      return;
    }
    if (sample.status === 'motion') {
      androidHeading.recordRotation(sample.rate, sample.time);
      return;
    }
    if (sample.status !== 'heading') return;
    const { accuracy, portrait, rotation } = sample;
    if (nativeCompassRotation !== undefined && nativeCompassRotation !== rotation)
      dropAndroidHeading('tilt', portrait);
    nativeCompassRotation = rotation;
    const arrival = performance.now();
    const reading = androidHeading.read(sample, arrival, magneticField, qiblaCheck?.gates);
    if (reading.ignored) { qiblaCheck?.reason('ignored'); return; }
    qiblaCheck?.reason(reading.reason);
    compassReading = { ...reading, arrival, accuracy:reading.platformAccuracy ?? (reading.checkedBy === 'fused' ? reading.fusedError : accuracy), portrait, levelKnown:true };
    clearTimeout(headingTimer);
    headingTimer = setTimeout(() => {
      if (qiblaCompassOn) dropAndroidHeading('stale', portrait);
    }, androidHeadingTimeout);
    renderQibla(true);
  }

  function showQiblaCheckStatus(message = '') {
    $('qiblaCheckStatus').textContent = translate(message);
    $('qiblaCheckStatus').hidden = !message;
  }

  function resetQiblaCheck() {
    clearTimeout(qiblaCheckTimer);
    clearTimeout(qiblaCopyTimer);
    qiblaCopyAttempt++;
    qiblaCheck = qiblaCheckResult = null;
    $('qiblaCheckText').value = '';
    $('qiblaCheckResult').hidden = true;
    $('runQiblaCheck').textContent = translate('Run 8-second check');
    showQiblaCheckStatus();
  }

  function qiblaCheckEligible() {
    return qiblaCompassOn && compassFocused && nativeVisible && !document.hidden &&
      !$('qiblaPanel').hidden && $('qiblaCalibration').open;
  }

  if (native && window.SalahCompassCheck && $('qiblaCheck')) {
    $('qiblaCheck').hidden = false;
    $('qiblaCalibration').addEventListener('toggle', () => {
      if (!$('qiblaCalibration').open && qiblaCheck) resetQiblaCheck();
    });
    $('runQiblaCheck').addEventListener('click', event => {
      if (!event.isTrusted || !qiblaCheckEligible()) return;
      if (qiblaCheck) { resetQiblaCheck(); return; }
      resetQiblaCheck();
      const run = compassRun;
      qiblaCheck = SalahCompassCheck.create();
      if (cfg.qiblaSound) qiblaCheck.feedback('enabled');
      $('runQiblaCheck').textContent = translate('Cancel check');
      showQiblaCheckStatus('Checking… Keep the phone flat and still.');
      qiblaCheckTimer = setTimeout(() => {
        if (!qiblaCheck || compassRun !== run || !qiblaCheckEligible()) { resetQiblaCheck(); return; }
        qiblaCheckResult = qiblaCheck.counts();
        qiblaCheck = null;
        $('qiblaCheckText').value = SalahCompassCheck.summary(SalahBuild.versionName, qiblaCheckResult);
        $('qiblaCheckResult').hidden = false;
        $('runQiblaCheck').textContent = translate('Run 8-second check');
        showQiblaCheckStatus('Summary ready. Review it, then copy it if you want to share it.');
      }, 8000);
    });
    const manual = 'Could not copy automatically. You can select and copy the summary below.';
    $('copyQiblaCheck').addEventListener('click', event => {
      if (!event.isTrusted || !qiblaCheckResult || !qiblaCheckEligible()) return;
      clearTimeout(qiblaCopyTimer);
      const attempt = ++qiblaCopyAttempt;
      native.send('copyQiblaCheck', { attempt, counts:qiblaCheckResult });
      qiblaCopyTimer = setTimeout(() => {
        if (attempt === qiblaCopyAttempt && qiblaCheckResult) showQiblaCheckStatus(manual);
      }, 1200);
    });
    native.on('qiblaCheckCopy', result => {
      if (result.attempt !== qiblaCopyAttempt || !qiblaCheckResult) return;
      clearTimeout(qiblaCopyTimer);
      showQiblaCheckStatus(result.copied ? 'Summary copied. Nothing was sent.' : manual);
    });
  }

  function endCompassReading() {
    clearTimeout(headingTimer);
    clearTimeout(calibrationTimer);
    calibrationTimer = calibrationSince = null;
    if (native) {
      if ($('qiblaCheck')) resetQiblaCheck();
      $('qiblaCalibration').open = false;
      $('qiblaCalibration').hidden = true;
    }
    guidanceNotice.reset();
    window.removeEventListener('deviceorientation', orientationHandler);
    window.removeEventListener('deviceorientationabsolute', orientationHandler);
    window.removeEventListener('devicemotion', motionHandler);
    window.removeEventListener('orientationchange', screenOrientationHandler);
    window.screen.orientation?.removeEventListener('change', screenOrientationHandler);
    pulseUntil = -Infinity;
    androidAlignment?.reset();
    androidAlignmentMark?.reset();
    androidGuide?.reset();
    androidNear?.reset();
    androidHeading?.reset();
    guideHold = -Infinity;
    if (native) {
      compassAudio.stop();
      native.send('stopCompass');
    }
    qiblaCompassOn = false;
    compassStarting = false;
    compassReading = null;

    nativeCompassRotation = undefined;
    webHeading?.reset(); webArrival?.reset(); webMark?.reset(); webNear?.reset(); webGuide?.reset();
    compassAudio.stop();
    lastCompassRotation = portraitReadyAt = 0;
    headingExpired = false;
  }
  function stopCompass() {
    compassRun++;
    endCompassReading();
    compassFailure = '';

    renderQibla();
  }
  function failCompass(message) {
    endCompassReading();
    compassFailure = message;
    renderQibla();
  }

  async function requestCompassAccess() {
    const orientation = window.DeviceOrientationEvent?.requestPermission?.(true);
    const motion = window.DeviceMotionEvent?.requestPermission?.();
    const [heading] = await Promise.allSettled([orientation, motion]);
    return heading.status === 'fulfilled' && (heading.value === undefined || heading.value === 'granted');
  }

  function maybeStartAndroidCompass() {
    if (!native || !nativeReady || !nativeVisible || !compassFocused || document.hidden ||
        !androidQiblaVisit || !cfg.permissionSetupDone ||
        !currentPlace || compassFailure || qiblaCompassOn || compassStarting) return;
    const run = ++compassRun;
    qiblaCompassOn = true;

    if (cfg.qiblaSound) compassAudioReady = compassAudio.resume();
    native.send('startCompass', { run });
    headingTimer = setTimeout(() => {
      if (run === compassRun && qiblaCompassOn && !compassReading) dropAndroidHeading('stale');
    }, 1700);
    renderQibla();
    void loadVariation().then(renderQibla);
  }

  function unlockAndroidCompassAudio() {
    if (native && androidQiblaVisit && !document.hidden && cfg.qiblaSound)
      compassAudioReady = compassAudio.unlock();
  }

  // A native deep link needs no motion prompt. A deliberate tap on the dial
  // still unlocks WebView audio on devices that require a web user gesture.
  if (native) $('qiblaPanel').addEventListener('click', event => {
    if (event.isTrusted && qiblaCompassOn && !event.target.closest('#qiblaChime'))
      unlockAndroidCompassAudio();
  });

  function startWebCompass(run) {
    if (run !== compassRun || $('qiblaPanel').hidden || document.hidden) return;
    compassStarting = false;
    qiblaCompassOn = true;
    compassPortrait = portraitScreen();
    if (!compassPortrait) compassReading = { portrait:false, tilted:true };
    window.addEventListener('deviceorientation', orientationHandler);
    window.addEventListener('deviceorientationabsolute', orientationHandler);
    window.addEventListener('devicemotion', motionHandler);
    window.addEventListener('orientationchange', screenOrientationHandler);
    window.screen.orientation?.addEventListener('change', screenOrientationHandler);
    headingTimer = setTimeout(() => {
      if (run === compassRun && qiblaCompassOn && !Number.isFinite(compassReading?.heading)) {
        headingExpired = true;
        compassReading = { reason:'stale',portrait:compassPortrait };
        renderQibla(); // Remain able to recover if the provider starts late.
      }
    }, 4200);
    renderQibla();
    void loadVariation().then(renderQibla);
  }

  async function maybeStartWebCompass(fromUser, retry = false) {
    if (native || $('qiblaPanel').hidden || document.hidden || qiblaCompassOn || compassStarting) return;
    if (typeof DeviceOrientationEvent === 'undefined' || !window.isSecureContext) {
      compassFailure = 'The true bearing is available below.';
      renderQibla();
      return;
    }
    if (needsWebPermission() && webPermission !== 'granted' && (!fromUser || webPermission === 'denied' && !retry)) {
      renderQibla();
      return;
    }
    const run = ++compassRun;
    compassFailure = '';
    if (!needsWebPermission() || webPermission === 'granted') {
      startWebCompass(run);
      return;
    }
    compassStarting = true;
    renderQibla();
    try {
      const allowed = await requestCompassAccess();
      webPermission = allowed ? 'granted' : 'denied';
      if (run !== compassRun) return;
      if (allowed) startWebCompass(run);
      else {
        compassStarting = false;
        renderQibla();
      }
    } catch {
      if (run === compassRun) {
        webPermission = 'denied';
        compassStarting = false;
        renderQibla();
      }
    }
  }
  if (!native) {
    $('startCompass').addEventListener('click', () => void maybeStartWebCompass(true,true));
    $('qiblaEnableSound').addEventListener('click', unlockWebCompassSound);
  }

  $('qiblaChime').checked = cfg.qiblaSound;
  $('qiblaChime').addEventListener('change', () => {
    cfg.qiblaSound = $('qiblaChime').checked;
    store();
    if (cfg.qiblaSound) {
      if (native) compassAudioReady = compassAudio.unlock();
      else unlockWebCompassSound();
    } else {
      if (native) stopAndroidCues();
      else { compassAudio.stop(); webGuide.reset(); }
    }
    syncWebSoundControl();
  });

  const fastingLabels = { fasted:'Fasted', due:'Missed', 'made-up':'Made up', 'make-up':'Make-up fast' };
  const fastingSymbols = { fasted:'✓', due:'•', 'made-up':'↺', 'make-up':'✓' };
  const fastingStore = 'salah-fasting-log';
  const countInputs = { fasted:$('undatedFasted'), missed:$('undatedMissed'), madeUp:$('undatedMadeUp') };
  const emptyCounts = { fasted:0, missed:0, madeUp:0 };
  const validCount = value => Number.isSafeInteger(value) && value >= 0;
  const validCounts = value => value && validCount(value.fasted) && validCount(value.missed) &&
    (value.madeUp === undefined || (validCount(value.madeUp) && value.madeUp <= value.fasted));
  let fastingKey = todayKey();
  let fastingFollowingToday = true;
  let fastingLog = readFastingLog();

  function validFastingRecords(records) {
    return Object.fromEntries(Object.entries(records).filter(([key, mark]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || typeof mark !== 'string' || !Object.hasOwn(fastingLabels, mark)) return false;
      const date = dateAtNoonUTC(key);
      return Number.isFinite(+date) && date.toISOString().slice(0, 10) === key;
    }));
  }
  function readFastingLog() {
    try {
      const stored = JSON.parse(localStorage.getItem(fastingStore) || '{}');
      const counts = validCounts(stored.undated) ? stored.undated : null;
      return { entries:validFastingRecords(stored), counts };
    } catch { return { entries:{}, counts:null }; }
  }
  function writeFastingLog(log) {
    localStorage.setItem(fastingStore, JSON.stringify({ ...log.entries, ...(log.counts && { undated:log.counts }) }));
    fastingLog = log;
    if (!$('fastingPanel').hidden) renderFasting();
  }

  function saveFastingCount(key, count) {
    const updated = readFastingLog();
    const previous = { ...emptyCounts, ...updated.counts };
    const exceedsFasted = key === 'madeUp' && count > previous.fasted;
    if (!validCount(count) || exceedsFasted) {
      countInputs[key].value = previous[key];
      $('fastingCountStatus').textContent = exceedsFasted ? 'Make-up fasts cannot exceed the days fasted.' : 'Enter a whole number of days.';
      return;
    }
    try {
      const next = { ...previous, [key]:count };
      const adjusted = next.madeUp > next.fasted;
      const madeUp = Math.min(next.madeUp, next.fasted);
      updated.counts = { fasted:next.fasted, missed:next.missed, ...(madeUp && { madeUp }) };
      writeFastingLog(updated);
      countInputs[key].value = count;
      $('fastingCountStatus').textContent = adjusted ? 'Make-up count adjusted to ' + madeUp + '.' : '';
    } catch {
      countInputs[key].value = previous[key];
      $('fastingCountStatus').textContent = 'Could not save this count.';
    }
  }
  $('fastingTotals').addEventListener('click', event => {
    const button = event.target.closest('button[data-count]');
    if (!button) return;
    const key = button.dataset.count;
    const count = readFastingLog().counts?.[key] ?? 0;
    saveFastingCount(key, count + Number(button.dataset.step));
  });
  $('fastingTotals').addEventListener('change', event => {
    const key = event.target.dataset.count;
    if (key) saveFastingCount(key, event.target.valueAsNumber);
  });
  $('fastingTotals').addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('input[data-count]')) event.target.blur();
  });

  const upcomingFormat = new Intl.DateTimeFormat(uiLocale, { timeZone:'UTC', day:'numeric', month:'short', year:'numeric' });
  const occasionDialog = $('occasionDialog');
  let lastOccasionDate, openedOccasion;
  let listedOccasions = {};
  function renderIslamicDates(today) {
    const key = hijriDayKey(today, getDay(today), Date.now());
    if (key === lastOccasionDate || occasionDialog.open) return;
    lastOccasionDate = key;
    const { dates, fasts, worship } = SalahHijri.upcoming(key);
    const { ramadan, ...eids } = dates;
    listedOccasions = { ...fasts, ...dates, ...worship };
    const available = Object.keys(dates).length > 0;
    $('datesUnavailable').hidden = available;
    $('occasionGroups').hidden = !available;
    renderOccasions('upcomingFasts', { ...fasts, ...(ramadan && { ramadan }) });
    renderOccasions('upcomingEids', eids);
    renderOccasions('upcomingWorship', worship);
  }

  function occasionStart(id, event) {
    return id === 'qadr' ? dayShift(event.from, -1) : event.from;
  }
  function occasionLabels(id, event) {
    const start = occasionStart(id, event);
    const from = dateAtNoonUTC(start), to = event.to && dateAtNoonUTC(event.to);
    let date = upcomingFormat.format(from);
    if (to && start !== event.from) {
      date = translate('Sunset {from} to dawn {to}', { from:date, to:upcomingFormat.format(to) });
    } else if (to && start !== event.to) {
      date = typeof upcomingFormat.formatRange === 'function' ? upcomingFormat.formatRange(from, to) :
        date + ' – ' + upcomingFormat.format(to);
    }
    const { name, kind, ruling } = SalahHijri.occasion(id, cfg.language);
    const title = id === 'ashura' && to ? translate('Ashura and the day before') : name;
    const hijri = SalahHijri.periodLabel(event.from, event.to, cfg.language);
    return { title, kind, ruling, date, hijri };
  }

  function renderOccasions(elementId, occasions) {
    const ordered = Object.entries(occasions).sort((a, b) => occasionStart(...a).localeCompare(occasionStart(...b)));
    $(elementId).innerHTML = ordered.map(([id, event]) => {
      const { title, kind, ruling, date, hijri } = occasionLabels(id, event);
      return `<li data-occasion="${id}"><button class="occasion" type="button" aria-haspopup="dialog" aria-controls="occasionDialog">
        <time datetime="${occasionStart(id, event)}">${date}</time><span><strong>${title}</strong>
          <span class="occasion-hijri">${hijri}</span><span class="occasion-ruling" data-kind="${kind}">${ruling}</span>
        </span><span class="occasion-chevron" aria-hidden="true"></span>
      </button></li>`;
    }).join('');
  }

  $('occasionGroups').addEventListener('click', event => {
    const button = event.target.closest('.occasion');
    if (!button || occasionDialog.open) return;
    const id = button.parentElement.dataset.occasion;
    const { title, kind, ruling, date, hijri } = occasionLabels(id, listedOccasions[id]);
    const { notes, sources, comparisons, refs } = SalahHijri.occasion(id, cfg.language);
    openedOccasion = id;
    $('occasionDialogTitle').textContent = title;
    $('occasionDialogDate').textContent = date + ' · ' + hijri;
    $('occasionDialogRuling').textContent = ruling;
    $('occasionDialogRuling').dataset.kind = kind;
    $('occasionNotes').innerHTML = notes.map(note => `<p>${note}</p>`).join('');
    if (id === 'ramadan') $('occasionNotes').append(SalahLearn.fastingGuide(isArabic, true));
    $('occasionEvidence').innerHTML = sources.map(({ name, arName, url, arabic, meaning, pronunciation }) => `
      <div class="occasion-source">
        <a href="${url}" target="_blank" rel="noopener noreferrer">${isArabic ? arName || SalahLocale.arabicReference(name) : name}</a>
        ${arabic ? `<blockquote lang="ar" dir="rtl">${arabic}</blockquote>` : ''}
        ${!isArabic && pronunciation ? '<p class="lesson-pronunciation" lang="en-GB" dir="ltr">' + pronunciation + '</p>' : ''}
        ${isArabic ? '' : '<p>' + meaning + '</p>'}
      </div>`).join('');
    $('occasionViews').replaceChildren(...(comparisons?.length ? [SalahLearn.renderComparisons(comparisons, isArabic)] : []));
    const references = refs?.map(({ name, arName, url }) => [name, url, arName]);
    $('occasionReferences').replaceChildren(...(references?.length ?
      [SalahLearn.referencePanel(references, isArabic, translate('Further reading'))] : []));
    occasionDialog.showModal();
    occasionDialog.querySelector('.occasion-dialog-body').scrollTop = 0;
    $('occasionDialogTitle').focus({ preventScroll:true });
  });
  occasionDialog.addEventListener('click', event => {
    if (event.target !== occasionDialog) return;
    const bounds = occasionDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) occasionDialog.close();
  });
  occasionDialog.addEventListener('close', () => {
    if ($('datesPanel').hidden) return;
    renderIslamicDates(todayKey());
    $('occasionGroups').querySelector(`[data-occasion="${openedOccasion}"] button`)?.focus({ preventScroll:true });
  });

  function fastingBalance(entries, totals) {
    const missed = [], fasted = [];
    let covered = 0, undatedDue = totals.missed;
    for (const [key, mark] of Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))) {
      if (mark === 'due') missed.push(key);
      if (mark === 'fasted' || mark === 'make-up') fasted.push(key);
      if (mark !== 'make-up') continue;
      // A dated make-up can cover an earlier dated miss or a missed day without a date.
      if (covered < missed.length) covered++;
      else undatedDue = Math.max(0, undatedDue - 1);
    }
    const undatedCovered = Math.min(undatedDue, totals.madeUp);
    covered += totals.madeUp - undatedCovered;
    return {
      fasted, due:missed.slice(covered), coveredDates:new Set(missed.slice(0, covered)),
      undatedDue:undatedDue - undatedCovered
    };
  }

  const fastingWeekFormat = new Intl.DateTimeFormat(uiLocale, {
    timeZone:'UTC', year:'numeric', month:'short', day:'numeric'
  });
  function renderFasting(restoreFocus = false) {
    const date = dateAtNoonUTC(fastingKey), today = todayKey();
    const { entries:fastingRecords, counts } = fastingLog;
    const totals = { ...emptyCounts, ...counts };
    const { fasted, due, coveredDates, undatedDue } = fastingBalance(fastingRecords, totals);
    const markForDate = key => coveredDates.has(key) ? 'made-up' : fastingRecords[key] || '';
    for (const [key, input] of Object.entries(countInputs)) {
      if (input !== document.activeElement) input.value = totals[key];
      $('fastingTotals').querySelector(`button[data-count="${key}"][data-step="-1"]`).disabled = totals[key] === 0;
    }
    countInputs.madeUp.max = totals.fasted;
    $('fastingTotals').querySelector('button[data-count="madeUp"][data-step="1"]').disabled = totals.madeUp >= totals.fasted;
    const dayOfWeek = (date.getUTCDay() + 6) % 7;
    const week = cfg.fastingView === 'week';
    const startKey = week ? dayShift(fastingKey, -dayOfWeek) : fastingKey.slice(0, 7) + '-01';
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12)).getUTCDate();
    const days = week ? 7 : lastDay;
    const endKey = dayShift(startKey, days - 1);
    const first = dateAtNoonUTC(startKey), last = dateAtNoonUTC(endKey);
    const blanks = week ? 0 : (first.getUTCDay() + 6) % 7;
    const grid = $('fastingDays');
    const focusInGrid = grid.contains(document.activeElement);

    $('fastingView').dataset.view = cfg.fastingView;
    for (const button of $('fastingLayouts').children)
      button.setAttribute('aria-pressed', button.dataset.fastingView === cfg.fastingView);
    $('fastingPrevious').setAttribute('aria-label', 'Previous ' + cfg.fastingView);
    $('fastingNext').setAttribute('aria-label', 'Next ' + cfg.fastingView);
    $('fastingToday').hidden = fastingKey === today;
    const range = () => typeof fastingWeekFormat.formatRange === 'function' ? fastingWeekFormat.formatRange(first, last) :
      fastingWeekFormat.format(first) + ' – ' + fastingWeekFormat.format(last);
    $('fastingMonth').textContent = week ? range() :
      date.toLocaleDateString(uiLocale, { timeZone:'UTC', month:'long', year:'numeric' });
    grid.innerHTML = '<span aria-hidden="true"></span>'.repeat(blanks) + Array.from({ length:days }, (_, i) => {
      const key = dayShift(startKey, i);
      const mark = markForDate(key);
      const selected = key === fastingKey;
      const label = prettyKey(key) + (mark ? (isArabic ? '، ' : ', ') + translate(fastingLabels[mark]) : '');
      return '<button type="button" class="fast-day" data-date="' + key + '" data-mark="' + mark +
        '" tabindex="' + (selected ? 0 : -1) + '" aria-label="' + label + '" aria-pressed="' + selected +
        '" aria-controls="fastingDetail"' + (key === today ? ' aria-current="date"' : '') +
        '><span>' + Number(key.slice(-2)) + '</span><small aria-hidden="true">' + (fastingSymbols[mark] || '') + '</small></button>';
    }).join('');
    if (restoreFocus || focusInGrid) grid.querySelector('[aria-pressed="true"]').focus();

    const inView = fasted.filter(key => key >= startKey && key <= endKey).length;
    $('fastingCompleted').textContent = fasted.length + totals.fasted;
    $('calendarFasted').textContent = inView + ' fasted this ' + cfg.fastingView;
    $('fastingDue').textContent = due.length + undatedDue;
    $('fastingDueDates').innerHTML = due.map(key =>
      '<button type="button" class="text-button" data-date="' + key + '">' + prettyKey(key) + '</button>').join('') +
      (undatedDue ? `<p>${undatedDue} without dates</p>` : due.length ? '' : '<p>No fasts left to make up.</p>');

    $('fastingRelative').textContent = fastingKey === today ? 'Today' : '';
    $('fastingDate').textContent = date.toLocaleDateString(uiLocale, {
      timeZone:'UTC', weekday:'long', day:'numeric', month:'long', ...(date.getUTCFullYear() !== dateAtNoonUTC(today).getUTCFullYear() && { year:'numeric' })
    });

    const times = getDay(fastingKey);
    const estimated = times.valid && isEstimated(times, 'fajr');
    $('fastingFajr').textContent = fmt(times.fajr);
    $('fastingEstimated').hidden = !estimated;
    $('fastingIftar').textContent = fmt(times.maghrib);
    const minutes = times.maghrib && times.fajr ? Math.round((times.maghrib - times.fajr) / 60000) : 0;
    $('fastingDuration').textContent = minutes > 0 ? Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm' : '—';
    $('fastingLengthLabel').hidden = minutes <= 0;
    $('fastingEstimate').textContent = !currentPlace ? 'Use your location to see local Fajr and iftar.' :
      times.sourceFallback ? 'Using local times for this date.' :
      !times.fajr ? 'Fajr is unavailable under the selected method.' : '';

    const mark = markForDate(fastingKey);
    const badge = $('fastingMark');
    badge.textContent = fastingLabels[mark] || '';
    badge.dataset.status = mark;
    badge.hidden = !mark;
    $('fastingQuestion').hidden = !!mark;
    $('fastingMadeUp').hidden = mark !== 'due';
    const makeUpAction = $('logFastingMakeUp');
    makeUpAction.hidden = mark !== 'make-up' && (fastingKey > today || (!!mark && mark !== 'fasted'));
    makeUpAction.textContent = mark === 'make-up' ? 'Change to a regular fast' : 'Log as a make-up fast';
    makeUpAction.dataset.fastStatus = mark === 'make-up' ? 'fasted' : 'make-up';
    $('clearFastingEntry').hidden = !mark;
    if (providerSelected() && navigator.onLine) void fetchOnline('moonsighting',fastingKey);
  }

  function selectFastingDate(key, focus = false) {
    fastingKey = key;
    fastingFollowingToday = key === todayKey();
    $('fastingStatus').textContent = '';
    renderFasting(focus);
  }
  function changeFastingPeriod(offset) {
    if (cfg.fastingView === 'week') {
      selectFastingDate(dayShift(fastingKey, offset * 7));
      return;
    }
    const [year, month, day] = fastingKey.split('-').map(Number);
    const last = new Date(Date.UTC(year, month + offset, 0, 12)).getUTCDate();
    const date = new Date(Date.UTC(year, month - 1 + offset, Math.min(day, last), 12));
    selectFastingDate(date.toISOString().slice(0, 10));
  }
  $('fastingPrevious').addEventListener('click', () => changeFastingPeriod(-1));
  $('fastingNext').addEventListener('click', () => changeFastingPeriod(1));
  $('fastingToday').addEventListener('click', () => selectFastingDate(todayKey()));
  $('fastingLayouts').addEventListener('click', event => {
    const button = event.target.closest('[data-fasting-view]');
    if (!button) return;
    cfg.fastingView = button.dataset.fastingView;
    store();
    renderFasting();
  });
  function openFastingDate(event) {
    const day = event.target.closest('button[data-date]');
    if (!day) return;
    selectFastingDate(day.dataset.date);
    $('fastingDate').focus({ preventScroll:true });
    $('fastingDetail').scrollIntoView({ block:'nearest' });
  }
  $('fastingDays').addEventListener('click', openFastingDate);
  $('fastingDueDates').addEventListener('click', openFastingDate);
  $('fastingDays').addEventListener('keydown', event => {
    const offsets = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 };
    const step = offsets[event.key];
    if (!step) return;
    event.preventDefault();
    selectFastingDate(dayShift(fastingKey, step), true);
  });
  document.querySelector('.fasting-actions').addEventListener('click', event => {
    const button = event.target.closest('[data-fast-status]');
    if (!button || button.closest('[hidden]')) return;
    const mark = button.dataset.fastStatus;
    const updated = readFastingLog();
    if (mark) updated.entries[fastingKey] = mark;
    else delete updated.entries[fastingKey];
    try {
      writeFastingLog(updated);
      $('fastingStatus').textContent = mark ? fastingLabels[mark] + ' saved.' : 'Entry cleared.';
      if (button.closest('[hidden]')) $('fastingDate').focus({ preventScroll:true });
    } catch {
      $('fastingStatus').textContent = 'Could not save this entry.';
    }
  });
  window.addEventListener('storage', event => {
    if (event.key !== fastingStore && event.key !== null) return;
    fastingLog = readFastingLog();
    for (const [key, input] of Object.entries(countInputs)) input.value = fastingLog.counts?.[key] ?? 0;
    if (!$('fastingPanel').hidden) renderFasting();
  });

  $('saveFastingLog').addEventListener('click', async () => {
    const status = $('fastingBackupStatus');
    const { entries, counts } = readFastingLog();
    const backup = { format:fastingStore, entries, ...(counts && { undated:counts }) };
    if (!Object.keys(entries).length && !counts) {
      status.textContent = 'There are no fasting entries to save.';
      return;
    }
    if (native) {
      native.send('saveBackup', { data:JSON.stringify(backup) });
      return;
    }
    const file = new File([JSON.stringify(backup)], 'Salah-fasting-log.json', { type:'application/json' });
    if (isStandalone() && navigator.canShare?.({ files:[file] })) {
      try {
        await navigator.share({ files:[file] });
        status.textContent = 'Fasting log shared.';
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    status.textContent = 'Fasting log ready to save.';
  });
  $('chooseFastingLog').addEventListener('click', () => $('restoreFastingLog').click());
  $('restoreFastingLog').addEventListener('change', async () => {
    const input = $('restoreFastingLog'), file = input.files?.[0];
    const status = $('fastingBackupStatus');
    if (!file) return;
    input.value = '';
    let entries, counts;
    try {
      if (file.size > 1048576) throw Error('File too large');
      const backup = JSON.parse(await file.text());
      if (backup.format !== fastingStore || !backup.entries || Array.isArray(backup.entries) ||
          typeof backup.entries !== 'object') throw Error('Invalid backup');
      entries = validFastingRecords(backup.entries);
      if (backup.undated !== undefined && !validCounts(backup.undated)) throw Error('Invalid counts');
      counts = backup.undated;
      if (Object.keys(entries).length !== Object.keys(backup.entries).length) throw Error('Invalid entries');
    } catch {
      status.textContent = 'Choose a fasting log saved from Salah.';
      return;
    }
    try {
      const current = readFastingLog();
      const restored = { ...entries, ...current.entries };
      const added = Object.keys(restored).length - Object.keys(current.entries).length;
      writeFastingLog({ entries:restored, counts:current.counts || counts || null });
      status.textContent = 'Restored ' + added + ' ' + (added === 1 ? 'entry' : 'entries') +
        (counts && !current.counts ? ' and undated counts.' : '.');
    } catch {
      status.textContent = 'Could not restore the fasting log.';
    }
  });

  const screenIds = {today:'today', qibla:'qiblaPanel', fasting:'fastingPanel', dates:'datesPanel', learn:'learnPanel',
    sounds:'soundPanel', settings:'settingsDialog'};
  function showScreen(target, fromUser = false) {
    if (target === 'compare') {
      target = 'settings';
      $('comparisonPanel').open = true;
    }
    if (!Object.hasOwn(screenIds, target)) target = 'today';
    if (native && androidQiblaVisit !== (target === 'qibla')) {
      androidQiblaVisit = target === 'qibla';
      compassFailure = '';
    }
    for (const [name,id] of Object.entries(screenIds)) {
      $(id).hidden = name !== target;
    }
    if (target !== 'dates' && occasionDialog.open) occasionDialog.close();
    if (target !== 'learn') SalahRemembrance.close();
    document.querySelectorAll('[data-screen-target]').forEach(button => {
      const active = button.dataset.screenTarget === target;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
      button.tabIndex = active ? 0 : -1;
    });
    if (target === 'today' && dayInfo?.valid) { renderHijriDate(); renderHero(dayInfo); renderPrayerList(dayInfo); updateSunChart(Date.now()); }
    if (target === 'settings') {
      showSettings();
      if (comparisonOpen()) renderComparison();
    }
    if (target === 'sounds') renderNotificationControl();
    if (target === 'fasting') renderFasting();
    if (target === 'dates') renderIslamicDates(todayKey());
    if (target === 'qibla') {
      if (fromUser) unlockAndroidCompassAudio();
      maybeStartAndroidCompass();
      void maybeStartWebCompass(fromUser);
      if (fromUser) unlockWebCompassSound();
      renderQibla();
      void loadVariation().then(renderQibla);
    } else if (qiblaCompassOn || compassStarting) stopCompass();
    const hash = target === 'today' ? '' : '#' + target;
    if (location.hash !== hash) {
      try { window.history.replaceState(null, '', location.pathname + location.search + hash); } catch {}
    }
    window.scrollTo({top:0,behavior:'instant'});
  }
  function openRemembrance(period, entry) {
    SalahRemembrance.open(period || SalahRemembrance.periodAt(getDay(todayKey()), Date.now()), entry);
  }
  $('openRemembrance').addEventListener('click', () => openRemembrance());
  $('openGeneralRemembrance').addEventListener('click', () => openRemembrance('general'));
  $('openOccasionRemembrance').addEventListener('click', () => openRemembrance('occasions'));
  function openWidgetScreen(screen) {
    const reader = /^remembrance(?:-(morning|evening|general)(?:\/([a-z0-9-]{1,40}))?)?$/.exec(screen);
    if (reader) {
      showScreen('learn');
      SalahLearn.close();
      openRemembrance(reader[1], reader[2]);
      return true;
    }
    if (screen !== 'today' && screen !== 'qibla') return false;
    showScreen(screen);
    return true;
  }
  function openRemembranceLink() {
    return openWidgetScreen(location.hash.slice(1));
  }
  window.addEventListener('hashchange', openRemembranceLink);
  document.querySelector('.app-dock').addEventListener('click', e => {
    const button = e.target.closest('button[data-screen-target]');
    if (button) showScreen(button.dataset.screenTarget, e.isTrusted);
  });
  document.querySelector('.app-dock').addEventListener('keydown',e=>{
    const controls=[...document.querySelectorAll('.app-dock button')];
    const idx=controls.indexOf(document.activeElement);
    if(idx<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='Home'?0:e.key==='End'?controls.length-1:(idx+((e.key==='ArrowRight') !== isArabic ? 1 : -1)+controls.length)%controls.length;
    controls[next].tabIndex=0;controls[next].focus();showScreen(controls[next].dataset.screenTarget, e.isTrusted);
  });
  document.querySelector('.brand').addEventListener('click', event => {
    event.preventDefault();
    showScreen('today');
  });

  const permissionSetup = $('permissionSetup');
  const canAskForMotion = !native && window.isSecureContext && [window.DeviceOrientationEvent, window.DeviceMotionEvent]
    .some(sensor => typeof sensor?.requestPermission === 'function');
  async function finishPermissionSetup(useDevice) {
    if (cfg.permissionSetupDone) return;
    cfg.permissionSetupDone = true;
    cfg.useDeviceLocation = useDevice && canUseLocation;
    requestingLaunchMotion = useDevice && canAskForMotion;
    store();
    permissionSetup.close();
    renderLocationState();
    maybeStartAndroidCompass();
    if (!useDevice) return;
    void audio.unlock();
    try {
      if (requestingLaunchMotion) webPermission = (await requestCompassAccess()) ? 'granted' : 'denied';
    } catch {
      // Start compass remains available for retrying from the Qibla screen.
    } finally {
      requestingLaunchMotion = false;
      startTracking(true);
    }
  }
  $('allowPermissions').addEventListener('click', () => void finishPermissionSetup(true));
  $('skipPermissions').addEventListener('click', () => void finishPermissionSetup(false));
  permissionSetup.addEventListener('cancel', event => {
    event.preventDefault();
    void finishPermissionSetup(false);
  });

  for (const button of document.querySelectorAll('[data-find-location]'))
    button.addEventListener('click', requestDeviceLocation);

  if (native) {
    const accessDialog = $('restoreAndroidAccess');
    const restoreButtons = [...accessDialog.querySelectorAll('[data-restore-access]')];
    const locationAccess = ['location', 'precise', 'deviceLocation'];
    const restoreActions = {
      location:requestDeviceLocation,
      precise:() => native.send('openLocationPermissions'),
      deviceLocation:() => native.send('openLocationSettings'),
      notifications:() => native.send('allowNotifications'),
      exactAlarms:() => native.send('allowExact'),
      fullScreenAlarms:() => native.send('allowFullScreen')
    };
    const dismissedAccess = new Set();
    let accessState;
    function showAccessRecovery() {
      if (!accessState || !cfg.permissionSetupDone || permissionSetup.open || document.hidden || !nativeVisible) return;
      if (nativeStatus?.adhanPlaying || nativeStatus?.wake?.playback) {
        if (accessDialog.open) accessDialog.close();
        return;
      }
      let restoring = false;
      for (const button of restoreButtons) {
        const key = button.dataset.restoreAccess;
        const location = locationAccess.includes(key);
        const lost = accessState[key + 'Missing'] === true;
        const missing = key === 'fullScreenAlarms' ? accessState.fullScreenWanted && accessState.fullScreenAlarms === false :
          lost || (!location && cfg.useDeviceLocation && accessState.location && accessState[key] === false);
        if (!missing) dismissedAccess.delete(key);
        button.hidden = !missing || dismissedAccess.has(key) || (location && !cfg.useDeviceLocation);
        if (!button.hidden && lost) restoring = true;
      }
      const screenAccess = restoreButtons.find(button => button.dataset.restoreAccess === 'fullScreenAlarms');
      const justScreenAccess = !screenAccess.hidden && restoreButtons.every(button => button === screenAccess || button.hidden);
      $('restoreAccessTitle').textContent = justScreenAccess ? 'Full-screen alarms' : restoring ? 'Restore Salah access' : 'Set up prayer alerts';
      $('restoreAccessHelp').textContent = justScreenAccess ? 'Allow full-screen alarms to show the alarm screen when your phone is locked.' :
        restoring ? 'Turn access back on to use prayer alerts, prayer times and Qibla.' :
          'Allow notifications and exact alarms for prayer alerts when Salah is closed.';
      if (restoreButtons.every(button => button.hidden)) {
        if (accessDialog.open) accessDialog.close();
      } else if (!accessDialog.open) {
        accessDialog.showModal();
      }
    }
    function dismissAccessRecovery() {
      for (const button of restoreButtons) {
        if (!button.hidden) dismissedAccess.add(button.dataset.restoreAccess);
      }
      accessDialog.close();
    }
    $('dismissAccessRecovery').addEventListener('click', dismissAccessRecovery);
    accessDialog.addEventListener('cancel', event => {
      event.preventDefault();
      dismissAccessRecovery();
    });
    for (const button of restoreButtons)
      button.addEventListener('click', () => restoreActions[button.dataset.restoreAccess]());
    native.on('accessStatus', access => {
      const previous = accessState;
      accessState = access;
      if (cfg.useDeviceLocation && previous && locationAccess.some(key => access[key] !== previous[key])) {
        stopTracking();
        if (!access.location) clearAndroidSchedule();
        startTracking();
      }
      showAccessRecovery();
    });
    document.addEventListener('visibilitychange', showAccessRecovery);
    native.on('location', trackAndroidPosition);
    native.on('compass', readAndroidCompass);
    native.on('alignmentHapticResult', result => {
      if (result.run === compassRun && qiblaCompassOn && compassFocused && cfg.qiblaSound &&
          !document.hidden && !$('qiblaPanel').hidden)
        androidAlignment.acknowledge(result.time, result.recheck);
    });
    native.on('compassFocus', message => {
      const focused = message.focused === true;
      compassFocused = focused;
      if (focused) maybeStartAndroidCompass();
      else if (qiblaCompassOn) stopCompass();
    });
    native.on('scheduleStatus', status => {
      if ((status.wake?.playback && !nativeStatus?.wake?.playback) ||
          (status.adhanPlaying && !nativeStatus?.adhanPlaying)) stopSound();
      nativeStatus = status;
      if (scheduledPlace === undefined && status.place) {
        const place = status.place;
        if (SalahRegion.zone(place.lat, place.lng) === place.timeZone) scheduledPlace = place;
      }
      markDelivered((status.delivered || []).map(id => ({ id })));
      renderNotificationControl();
      showAccessRecovery();
      checkPrayerReminders();
    });
    native.on('dueAlerts', message => {
      markDelivered(message.alerts);
      if (document.hidden || !currentPlace || currentPlace.lat !== message.lat || currentPlace.lng !== message.lng) return;
      if (message.alerts.some(alert => alert.nativeAdhan)) stopSound();
      showReminder(message.alerts.map(alert => alert.title + ' · ' + alert.body).join('\n'));
      const start = message.alerts.find(alert => alert.playInApp);
      if (start && cfg.soundVolume > 0 && cfg.soundChoice !== 'off') void playSound(prayerSound(start.prayer));
    });
    native.on('backupResult', message => { $('fastingBackupStatus').textContent = message.text; });
    native.on('activity', message => {
      nativeVisible = message.visible;
      if (!message.visible) {
        lastForegroundAudio = undefined;
        pauseLocationAndCompass();
      } else {
        startTracking();
        maybeStartAndroidCompass();
        checkPrayerReminders();
        cacheAdhansAutomatically();
        showAccessRecovery();
      }
    });
    native.on('back', () => {
      if (permissionSetup.open) void finishPermissionSetup(false);
      else if (accessDialog.open) dismissAccessRecovery();
      else if (occasionDialog.open) occasionDialog.close();
      else if (SalahRemembrance.close()) return;
      else if (!$('learnPanel').hidden && SalahLearn.close()) return;
      else if ($('today').hidden) showScreen('today');
      else native.send('background');
    });
    native.on('widget', message => openWidgetScreen(message.screen));
    nativeReady = true;
    native.send('ready');
    native.send('setLanguage', { language:cfg.language });
    native.send('setAdhanVolume', { volume:Math.round(cfg.soundVolume) });
  }
  if (!openRemembranceLink()) showScreen(location.hash.slice(1));
  cacheAdhansAutomatically();

  window.addEventListener('online', () => { $('offlineIndicator').hidden=true; failedOnline.clear(); loadComparison(); void cacheAdhansAutomatically(); });
  window.addEventListener('offline', () => { $('offlineIndicator').hidden=false; render(); });

  renderQibla();
  if (!native && 'serviceWorker' in navigator && location.protocol !== 'file:')
    navigator.serviceWorker.register('./sw.js', { updateViaCache:'none' }).catch(() => {});
  initTimingDiagnosticUI(); render(); startTracking();
  if (!cfg.permissionSetupDone && (canUseLocation || canAskForMotion) && typeof permissionSetup.showModal === 'function') {
    $('permissionLocation').hidden = !canUseLocation;
    $('permissionMotion').hidden = !canAskForMotion;
    $('allowPermissions').textContent = canUseLocation ?
      canAskForMotion ? 'Allow location and compass' : 'Allow location' : 'Allow compass';
    permissionSetup.showModal();
  }
})();
