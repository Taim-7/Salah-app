(() => {
  'use strict';

  const build = globalThis.SalahBuild;
  const validVersion = ({ versionName, versionCode }) => typeof versionName === 'string' &&
    /^\d+\.\d+\.\d+$/.test(versionName) && Number.isSafeInteger(versionCode) && versionCode > 0;

  function workerBuild(worker) {
    if (!worker) return Promise.resolve(0);
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = code => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(Number.isSafeInteger(code) ? code : 0);
      };
      const timer = setTimeout(() => finish(0), 2000);
      channel.port1.onmessage = event => finish(event.data);
      worker.postMessage('salah-version', [channel.port2]);
    });
  }

  function waitUntil(target, event, condition) {
    return new Promise((resolve, reject) => {
      const check = () => { if (condition()) finish(); };
      const finish = error => {
        clearTimeout(timer);
        target.removeEventListener(event, check);
        if (error) reject(error); else resolve();
      };
      const timer = setTimeout(() => finish(new Error('Update timed out')), 45000);
      target.addEventListener(event, check);
      check();
    });
  }

  async function applyWebUpdate(expected) {
    const service = navigator.serviceWorker;
    const registration = await service?.getRegistration();
    if (registration && await workerBuild(service.controller) < expected) {
      await registration.update();
      const worker = registration.waiting || registration.installing || registration.active;
      if (!worker) throw new Error('Website update is not ready');
      await waitUntil(worker, 'statechange', () => worker.state !== 'installing');
      if (await workerBuild(worker) < expected) throw new Error('Website update is not ready');
      if (worker.state === 'installed') worker.postMessage('salah-activate');
      await waitUntil(service, 'controllerchange', () => service.controller === worker);
    }
    location.reload();
  }

  function init(translate, native) {
    const section = document.getElementById('softwareUpdates');
    const version = document.getElementById('installedVersion');
    const status = document.getElementById('updateStatus');
    const check = document.getElementById('checkUpdates');
    const download = document.getElementById('downloadUpdate');
    const apply = document.getElementById('applyWebUpdate');
    const say = (text, values) => { status.textContent = translate(text, values); };
    let installed = build;
    let downloadRoot, latest;
    version.textContent = installed.versionName;
    section.hidden = false;
    if (native) {
      check.disabled = true;
      native.on('appVersion', message => {
        if (!validVersion(message)) return;
        installed = message;
        downloadRoot = message.downloadRoot;
        version.textContent = installed.versionName;
        check.disabled = false;
      });
    }

    check.addEventListener('click', async () => {
      check.disabled = true;
      latest = null;
      download.hidden = apply.hidden = true;
      download.removeAttribute('href');
      say('Checking for updates…');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const endpoint = native ? './updates/release.json' : './updates/web-release.json';
        const response = await fetch(endpoint + '?check=' + Date.now(), {
          cache:'no-store', signal:controller.signal
        });
        if (response.status === 404) {
          say('No update information is published yet.');
          return;
        }
        if (!response.ok) throw new Error('Update check failed');
        const release = await response.json().catch(() => null);
        if (!release || release.applicationId !== build.applicationId || !validVersion(release) ||
            (native ? release.apk !== 'Salah-Android-' + release.versionName + '.apk' : release.platform !== 'web')) {
          say('Published update information is invalid.');
          return;
        }
        if (release.versionCode <= installed.versionCode) {
          say('You have the latest version.');
          return;
        }
        if (native) {
          const address = new URL(release.apk, downloadRoot);
          download.href = address.href;
          download.hidden = false;
        } else {
          apply.hidden = false;
        }
        latest = release;
        say('Version {version} is available.', { version:release.versionName });
      } catch {
        say('Could not check for updates. Try again when online.');
      } finally {
        clearTimeout(timer);
        check.disabled = false;
      }
    });

    apply.addEventListener('click', async () => {
      if (!latest) return;
      apply.disabled = check.disabled = true;
      say('Updating the website…');
      try {
        await applyWebUpdate(latest.versionCode);
      } catch {
        say('The website update is not ready yet. Try again shortly.');
      } finally {
        apply.disabled = check.disabled = false;
      }
    });
  }

  window.SalahUpdates = { init };
})();
