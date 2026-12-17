# Salah 1.6.11 for Android

Install this signed APK over Salah 1.6.10. Do not uninstall Salah first. This is the same app and original signing key.

**One last manual download:** The old app still reads the website’s update file, so it will not offer this upgrade inside Settings. Once 1.6.11 is installed, open **Settings → Check for updates**. When there is a newer Android release, choose **Download and install** and confirm in Android’s installer. If Android asks, allow installs from Salah in system settings, then return. Nothing installs silently. The website and iPhone are unchanged.

**Qibla:** Hold the phone flat. Shorter pulses and quiet clicks help you close in. The softer near cue means within about 5.5°; the distinct exact cue means within 2° of the compass bearing. The number still shows how far off you are. After moving the phone to calibrate it, hold it flat and steady for a moment. The guide resumes when readings settle.

## Maintaining the Android release

This native source patch applies to the exact 1.6.10 Android project (version code 29), corresponding to main commit `0ef52ecc3b828bc7fc65207888a653a923a480bd`. Apply it inside the Android project, not the website tree. Version 1.6.11 uses build 30 and the same application ID.

Publish the verified in-place APK under `updates/` with its matching `updates/android-release.json` containing its byte count and SHA-256. Leave `updates/release.json` and the public PWA scripts unchanged. The app validates the APK’s identity, version, original signer and checksum before handing it to Android. The signer stays out of GitHub.

Widget layout and prayer rules are unchanged from 1.6.10. The final tests use simulated Android package/install state and browser audio; physical Galaxy installation, vibration strength and launcher behavior still need a handset check.
