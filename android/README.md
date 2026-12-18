# Android widgets and Qibla feedback

**Latest Android release:** [Salah 1.6.19](Android-1.6.19.md) · [download the signed APK](../updates/Salah-Android-1.6.19.apk). [1.6.17 notes](Android-1.6.17.md) · [1.6.16 notes](Android-1.6.16.md) · [1.6.15 notes](Android-1.6.15.md) · [1.6.14 notes](Android-1.6.14.md) · [1.6.12 notes](Android-1.6.12.md). Earlier: [Salah 1.6.11 and the new Android update channel](Android-1.6.11.md). The following section documents the 1.6.10 changes.

These are source patches for the separate Salah Android project. [Download the signed Android 1.6.10 APK](../updates/Salah-Android-1.6.10.apk). The shared website update feed is unchanged.

![Five widgets before and after, with Arabic layouts](Salah-Android-widgets.png)

- **Widgets:** The timetable uses a two-row grid when there is room and a list when narrow. The dashboard, current and next prayer, countdown and remembrance widgets also adapt to their size. In 1.6.10 the five widgets adapt to each pinned widget's size in English and Arabic. The previews above show the 1.6.9 design with sample times.
- **Qibla:** Silent taps guide your turn and get closer together as you approach Qibla. The two alignment notes have matching short and long pulses. Hold the phone flat and steady within 2°. Brief wobbles do not start the cue again. Turning off compass feedback stops both the sound and vibration. Compass audio follows your phone’s media volume, not the prayer sound slider. Android touch vibration settings still apply.

## Apply the changes

Start from a clean copy of the **Android 1.6.8 source**, where `app/build.gradle` and `web/` sit side by side. Do not run these commands in the website repository. The web scripts in the Qibla patch are the app’s bundled copy.

From that Android project directory, replace `/path/to/android` with the folder containing the two patches:

```sh
git apply --check /path/to/android/widgets.patch /path/to/android/qibla.patch
git apply /path/to/android/widgets.patch /path/to/android/qibla.patch
node /path/to/android/tests/compass-feedback.test.cjs .
```

The patches also work separately. The widget patch includes the English and Arabic picker images for older launchers. Use Git to apply it so the binary images are preserved.

For 1.6.10, start from the **Android 1.6.9 source** (including native 1.6.9 build 28 metadata). Check and apply [`1.6.9-to-1.6.10.patch`](1.6.9-to-1.6.10.patch) from that source folder. This patch applies to the Android project, not to the public website files. Use `versionName` 1.6.10 and `versionCode` 29 for the release build.

## Check the result

The two Java test files use JUnit 4 and Robolectric 4.16.1. In a test copy of the Android project, put them in `app/src/test/java/app/salah/prayer/`, add `testImplementation 'org.robolectric:robolectric:4.16.1'` to the app’s dependencies and enable `testOptions { unitTests.includeAndroidResources = true }` in its Android block. Run `./gradlew :app:testDebugUnitTest` or `gradlew.bat :app:testDebugUnitTest` on Windows. The widget tests write PNGs under the test working directory’s `build/salah-widget-renders*` folders.

The signed 1.6.10 checks covered 880 runtime widget renders and 20 picker previews across simulated Android 11 and 15, including Arabic RTL and enlarged text. The Samsung launcher and physical vibration were not tested. On a phone, also check your launcher’s resize handles and the feel of the vibration. Hold alignment, turn away for a moment, then face Qibla again. Each arrival should produce one pair of pulses, with no repeats while you hold still.

For a release, use the original signing key and a higher version code. A package signed with a different key cannot update an existing installation.
