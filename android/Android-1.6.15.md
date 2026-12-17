# Salah for Android 1.6.15

In Salah, go to **Settings → Check for updates**. You can also [install the signed APK](Salah-Android-1.6.15.apk) over the current app without uninstalling it.

## Qibla

- On Android, open **Qibla** to start the compass automatically. **Stop compass** keeps it off until you start it again or leave and return to that tab. Leaving the tab or backgrounding Salah stops the compass. It does not run from the prayer timetable.
- The compass can now turn green without restarting its check just because the phone reports heading and magnetic readings at different times. Green still needs a steady, trustworthy reading within 2°. If you’re close but those readings aren’t clear yet, the app says so and keeps the amber ring.
- Turning gives short tactile taps that follow the same rhythm as the existing clicks. Exact alignment gives two firmer vibrations with a noticeable pause between them. It plays once per confirmed arrival and does not stack with the turn taps.
- The **Compass feedback** switch and Android’s touch and media settings still apply. Prayer alerts, widgets, iPhone, and the website are unchanged.

## Release details

- Android ID: `app.salah.prayer.ukireland`; build: `34`.
- APK size: 14,109,253 bytes.
- APK SHA-256: `95cc2740c43f2680347a04d38083418b365f3994826047d9d450119af173e3df`.
- Signing certificate SHA-256: `daee0fcbe26185339e31f1a684516c45fabfcdd43b4184b86b158a537c78cd28` (unchanged).
- Only the dedicated Android feed advances. The patch applies to the Android 1.6.14 project. It makes no change to the live website.

Tests covered auto-start, manual stop, background/resume, the Qibla link, uneven heading and magnetic samples, stationary and genuinely uncertain readings, the two vibration patterns, and the in-app update flow from 1.6.14 using these exact signed bytes in an Android fixture. The new vibration and timing were not measured on a physical Galaxy.
