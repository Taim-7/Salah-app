# Salah for Android 1.6.13

Open **Settings → Check for updates** in Salah 1.6.11 or later. Confirm installation in Android after the download. You can also [download the signed APK](Salah-Android-1.6.13.apk) and install it over Salah without uninstalling.

## Qibla

- Open Qibla and tap **Start compass**. You get an estimated direction as soon as the phone has a usable reading, even while its compass is settling. The estimate is marked with a tilde and never gets the green indicator or the arrival sound.
- An amber band marks when you’re near the Qibla, around 5.5° away. A steady, reliable reading within 2° turns green and gives a different cue. The clicks and short taps as you turn stay the same.
- Keep your phone flat. If the reading keeps shifting, open **How to steady the compass** for the optional figure-eight guide. You do not have to restart after calibrating. The true and magnetic bearings remain available if the phone cannot give a live direction.
- Android and the website use clearer compass messages in English and Arabic. The website’s compass calculations and update version have not changed.

## Release details

- Application ID: `app.salah.prayer.ukireland`; build: `32`.
- APK size: 14,105,157 bytes.
- APK SHA-256: `f0fb21b824ca484600c1cd1ab4d34ba05ecea2004ff6ab735a6f7afe1fcf8b25`.
- APK signing certificate SHA-256: `daee0fcbe26185339e31f1a684516c45fabfcdd43b4184b86b158a537c78cd28` (unchanged).
- Android reads `android-release.json`; the website still uses its own `release.json`. The native source patch applies to the Android 1.6.12 project, not the website root.

Checks covered the exact signed app, early and uncertain readings, turn feedback, near and confirmed alignment, hearing and accessibility settings, prayer and widget behavior, and the in-app update path under simulated Android. Sensor, speaker, vibration and installation were not checked on a physical Galaxy.
