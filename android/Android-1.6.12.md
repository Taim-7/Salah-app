# Salah for Android 1.6.12

Open **Settings → Check for updates** in Salah 1.6.11 or newer. Download the update, then confirm installation in Android. You can also install [the signed APK](Salah-Android-1.6.12.apk) over your current Salah without uninstalling it. This release does not update the website or the iPhone Scriptable widgets.

## Qibla compass

- **Wait for the compass to settle.** While the phone is calibrating, tilted, returning an unreliable or stale reading, or detecting magnetic interference, the app hides the live needle and angle and stops the guidance sounds and vibrations. The true and magnetic bearings remain visible as references. If asked to calibrate, follow the illustrated figure eight away from metal or a magnetic case, then hold the phone screen-up and steady. Guidance resumes without restarting.
- **Feel and hear the turn.** These are short clicks with matching tactile taps as you actually turn the phone, not timed beeps while you stand still. Turning faster makes the teeth sound denser, with a tighter spacing near the Qibla. The switch marked **Compass feedback** and Android's media and touch-feedback settings still apply.
- **Two separate arrival cues.** With a trustworthy reading and a fine accuracy estimate, there's one cue when you're within about 5.5° and a distinct double tone and vibration when the reading settles within 2°. The angle shows what the phone measures. Even with a stable reading, a phone's compass is not exact; if it cannot report a fine accuracy estimate, Salah does not show the green lock or play those two arrival cues. A compass that reports no estimate can still give turning guidance if the independent magnetic readings agree.

## Release details

- Android app ID: `app.salah.prayer.ukireland`; version code: `31`.
- APK size: 14,105,157 bytes.
- APK SHA-256: `fe40e3a63cea7b08fb9b30b9ae0ec7e22bd1fc3dc8e0434491f05a189c78b3af`.
- APK signing certificate SHA-256: `daee0fcbe26185339e31f1a684516c45fabfcdd43b4184b86b158a537c78cd28` (same as 1.6.11).
- Only the Android update feed, `android-release.json`, advances with the APK. The website feed remains separate. The source patch applies to the native 1.6.11 project; it is not a patch to the deployed website.

Checks cover sensor confidence and recovery, rapid turns in both directions, audio and haptic requests, English and Arabic calibration, existing prayer/alarm/widget behavior, and the 1.6.11 update path against these signed bytes in an Android fixture. These checks do not measure the sensor, sound, vibration, or installation on a physical phone.
