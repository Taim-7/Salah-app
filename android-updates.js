(function (root) {
  'use strict';
  // The public website keeps its own updater. This controller runs only with the native bridge.
  const labels = {
    EN: {
      check: 'Check for updates', idle: 'Check GitHub for a newer Android APK.',
      checking: 'Checking for Android updates…', available: 'Android version {version} is available.',
      latest: 'You have the latest Android version.', ahead: 'This app is newer than the published Android release.',
      unpublished: 'No Android update information is available yet.',
      network: 'Could not check for updates. Check your connection and try again.',
      invalid: 'The Android update could not be verified. Nothing was installed.',
      downloading: 'Downloading Android update… {percent}',
      downloadFailed: 'The download stopped. Check your connection or available storage and try again.',
      verifying: 'Verifying the Android APK…', starting: 'Getting Android’s installer ready…',
      permission: 'Android needs your permission to install updates from Salah. Allow it in Settings, then come back here.',
      permissionManual: 'Open Android Settings → Apps → Special access → Install unknown apps → Salah, then return here.',
      ready: 'The verified update is ready to install.',
      confirm: 'Open Android’s installer and confirm the update.',
      installing: 'Confirm the update in Android’s installer. Salah may close briefly.',
      installed: 'Update installed. Open Salah again if it has closed.',
      cancelled: 'Installation was cancelled. Nothing was changed.',
      installFailed: 'Android did not finish installing the update. You can try again.',
      interrupted: 'The previous update was interrupted. Check for updates again.',
      downloadButton: 'Download and install', retry: 'Retry download', allow: 'Allow installs from Salah',
      permissionDone: 'I changed the permission', install: 'Install verified update',
      continue: 'Open Android installer', retryInstall: 'Try installation again'
    },
    AR: {
      check: 'تحقّق من تحديثات أندرويد', idle: 'تحقّق من توفر إصدار أحدث لأندرويد على GitHub.',
      checking: 'جارٍ التحقق من تحديثات أندرويد…', available: 'يتوفر إصدار أندرويد {version}.',
      latest: 'لديك أحدث إصدار لأندرويد.', ahead: 'إصدار تطبيقك أحدث من الإصدار المنشور لأندرويد.',
      unpublished: 'معلومات تحديث أندرويد غير متوفرة بعد.',
      network: 'تعذّر التحقق من التحديثات. تحقّق من الاتصال وحاول مرة أخرى.',
      invalid: 'تعذّر التحقق من صحة تحديث أندرويد. لم يُثبَّت شيء.',
      downloading: 'جارٍ تنزيل تحديث أندرويد… {percent}',
      downloadFailed: 'توقّف التنزيل. تحقّق من الاتصال أو مساحة التخزين وحاول مرة أخرى.',
      verifying: 'جارٍ التحقق من ملف تثبيت أندرويد…', starting: 'جارٍ تجهيز مثبّت أندرويد…',
      permission: 'يحتاج أندرويد إلى إذن لتثبيت التحديثات من تطبيق الصلاة. امنح الإذن من الإعدادات ثم عُد إلى هنا.',
      permissionManual: 'افتح إعدادات أندرويد ← التطبيقات ← الوصول الخاص ← تثبيت تطبيقات غير معروفة ← الصلاة، ثم عُد إلى هنا.',
      ready: 'تم التحقق من التحديث وهو جاهز للتثبيت.',
      confirm: 'افتح مثبّت أندرويد وأكّد التحديث.',
      installing: 'أكّد التحديث في مثبّت أندرويد. قد يُغلَق التطبيق مؤقتًا.',
      installed: 'تم تثبيت التحديث. افتح التطبيق مجددًا إذا أُغلِق.',
      cancelled: 'أُلغي التثبيت. لم يتغير شيء.',
      installFailed: 'لم يُكمل أندرويد تثبيت التحديث. يمكنك المحاولة مرة أخرى.',
      interrupted: 'توقّف التحديث السابق. تحقّق من التحديثات مجددًا.',
      downloadButton: 'تنزيل وتثبيت', retry: 'إعادة التنزيل', allow: 'السماح بالتثبيت من تطبيق الصلاة',
      permissionDone: 'تم تغيير الإذن', install: 'تثبيت التحديث بعد التحقق',
      continue: 'فتح مثبّت أندرويد', retryInstall: 'إعادة محاولة التثبيت'
    }
  };
  const actions = Object.freeze({
    available: 'downloadButton', downloadFailed: 'retry', permission: 'allow',
    permissionManual: 'permissionDone', ready: 'install', confirm: 'continue',
    cancelled: 'retryInstall', installFailed: 'retryInstall'
  });

  function init(native, arabic) {
    const words = labels[arabic ? 'AR' : 'EN'];
    const section = document.getElementById('softwareUpdates');
    const installed = document.getElementById('installedVersion');
    const status = document.getElementById('updateStatus');
    const check = document.getElementById('checkUpdates');
    const old = document.getElementById('downloadUpdate');
    const action = document.createElement('button');
    action.className = old.className;
    action.id = old.id;
    action.type = 'button';
    action.hidden = true;
    old.replaceWith(action);
    document.getElementById('applyWebUpdate').hidden = true;
    installed.textContent = root.SalahBuild.versionName;
    installed.dir = 'ltr';
    check.textContent = words.check;
    check.disabled = true;
    status.textContent = words.idle;
    section.hidden = false;
    const pct = new Intl.NumberFormat(arabic ? 'ar-u-nu-arab' : 'en-GB', {style:'percent'});
    function setText(element, value) {
      if (element.textContent !== value) element.textContent = value;
    }
    function lockButtons() { check.disabled = action.disabled = true; }
    native.on('androidUpdate', message => {
      const key = Object.hasOwn(words, message.status) ? message.status : 'invalid';
      const version = typeof message.available === 'string' ? '\u2066' + message.available + '\u2069' : '';
      const percent = pct.format(Math.max(0, Math.min(100, Number(message.progress) || 0)) / 100);
      if (typeof message.installed === 'string') setText(installed, message.installed);
      setText(status, words[key].replace('{version}', version).replace('{percent}', percent));
      check.disabled = message.canCheck !== true;
      action.hidden = !Object.hasOwn(actions, key);
      action.disabled = action.hidden;
      if (!action.hidden) setText(action, words[actions[key]]);
    });
    check.addEventListener('click', () => {
      lockButtons();
      native.send('updateCheck');
    });
    action.addEventListener('click', () => {
      lockButtons();
      native.send('updateAction');
    });
  }

  root.SalahAndroidUpdates = { init };
})(window);
