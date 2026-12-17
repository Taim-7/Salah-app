# Salah for Android 1.6.14

Open **Settings → Check for updates** in Salah 1.6.11 or later. You can also [install the signed APK](Salah-Android-1.6.14.apk) over your current app without uninstalling.

## Qibla

- The angle no longer has a tilde. Small unsteady readings are smoothed together, including across north, without slowing deliberate turns or changing the clicks as you turn.
- Amber still means near the Qibla. Green and the distinct alignment cue require a steady reading within 2°. If the phone reports low or unknown compass accuracy, Salah can still confirm alignment when its magnetic readings agree and are consistent with the local field. Conflicting or stale readings do not give a green lock.
- **Compass estimate** remains in the status text when appropriate. A phone’s compass can still be thrown off by magnetic interference. The true and magnetic bearings remain available as a reference.

## Release details

- Android ID: `app.salah.prayer.ukireland`; version code: `33`.
- APK size: 14,109,253 bytes.
- APK SHA-256: `2e1744f06b617dfd5cb0a4686be76c83146cfb0567445c3ee858bdb1dd30f4ca`.
- Signing certificate SHA-256: `daee0fcbe26185339e31f1a684516c45fabfcdd43b4184b86b158a537c78cd28` (unchanged).
- The source patch applies to the native Android 1.6.13 project, not the website repository root. The website, iPhone, prayer calculations, and widgets are unchanged. Only the dedicated Android update feed advances.

The regression checks include reported and corroborated readings, verified turn direction, magnetic disagreement, known bearing calculations, and the previous app’s update flow with these exact signed bytes in an Android fixture. A physical Galaxy was not available for sensor, audio, vibration or installation checks.
