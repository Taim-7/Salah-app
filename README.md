# Salah

Prayer times, Qibla and a fasting log for the UK and Ireland.

Built with help from AI.

## Setup

1. **Android:** [Download the signed Salah 1.6.17 APK](updates/Salah-Android-1.6.17.apk) and open it. If Salah is already installed, install over it without uninstalling. If you’re already on 1.6.11 or later, you can update from Settings instead.
2. **iPhone:** [Open Salah](https://taim-7.github.io/salah-app/) in Safari. Use **Share → Add to Home Screen**. After the first visit, the timetable, Qibla and Learn work offline.
3. **Other devices:** [Open Salah in your browser](https://taim-7.github.io/salah-app/).
4. In **Settings**, pick a town or allow location access, choose your prayer calculation method, and set your language and sound preferences.

## Prayer times and reading

The timetable uses a 12-hour clock. The red Forbidden rows show when to avoid general voluntary prayer. The night runs from Maghrib to the next Fajr. The timetable marks the first third and the selected end of Isha, and shows the preferred Isha window when it is available. [Ibn ‘Uthaymin’s explanation](https://old.binothaimeen.net/content/11812)

The app starts in English. You can change the language to Arabic in Settings, including place names and GPS labels. In English lessons and date details, Arabic verses and narrations appear above their English meanings. Some short prayer phrases also show how to say them. Related lessons open from the buttons below the relevant steps. Open Scholarly views to compare rulings. Open References in Learn or Further reading in Dates for source links.

In Learn, open Morning and evening adhkar and choose the time you want to read for. Open Remembrance to read du‘as and dhikr without a set time. Both readers show Arabic, transliteration and English meaning in English mode. Arabic mode shows the Arabic text. Read Background where it appears for the story behind a reading. The address ending in #remembrance opens the first reader. Use #remembrance-general to open the second.

## iPhone widgets

The `Salah-iPhone-Widgets` script is included in the website ZIP. Open it in Scriptable on iPhone. In Salah, open Settings and choose Copy widget settings, then choose Import Salah settings in Scriptable. The script can also save your current UK or Ireland location. Add a Scriptable Home Screen widget and choose this script. Use `next`, `countdown`, `timetable`, `dashboard` or `remembrance` in its Parameter field. Run the script and choose Preview widgets for sample data or Preview at saved location for your prayer times.

On iOS 16 or later, touch and hold the Lock Screen, choose Customise and add Scriptable. Choose the inline slot above the clock or a circle or rectangle below it. Tap the added widget to select the Salah script and enter a parameter. The inline slot shows the next prayer and its start time. The circle shows one prayer or countdown. The rectangle has room for the current and next prayers with `dashboard`, or a short reading with `remembrance`. The smaller Remembrance widgets open the full reading when the script has your Salah website address. In Scriptable, choose Lock Screen in the preview menu to try each size. iOS picks the colour treatment and refresh timing for Lock Screen widgets.

## Updates and Android development

On Android 1.6.17, the compass starts when you open Qibla and shows an estimated direction while it settles. You can stop it for that visit. Amber marks when you’re near the Qibla. When the readings are steady and you’re within 2°, the dial turns green and two firm taps confirm you’re lined up. Compass audio follows the phone’s media volume. [Android source changes and tests](android/README.md).

Under Settings → Updates, you can see the version you are running and check for a newer one. On the website, choose Update website when it appears. From Android 1.6.11 onward, choose Download and install when offered, then confirm in Android’s installer.

To publish a release, extract the website ZIP to the root of the Taim-7/salah-app repository. Publish the files in the updates folder along with the rest of the site. The website still uses `updates/release.json`. Android 1.6.11 and later read `updates/android-release.json` and verify the APK before opening Android’s confirmation screen.

The iPhone prayer widgets calculate times with Salah’s settings and the location saved in the script. The local calculation works offline. If you import the Moonsighting source, the script uses saved or requested times and displays local estimates if it cannot get them. Copy the settings again after changing location or prayer calculation settings. iOS controls when the widget refreshes.

## Islamic dates and Qibla

Dates shows the first and last days of Ramadan, the two Eids, Zakat al-Fitr and other observances with set dates or a defined range. The Hijri dates are estimates. Follow local crescent announcements for observances.

On Android, Qibla clicks and pulses follow how far and how fast you turn. The number shows how far you’re off. If the compass keeps shifting, open **How to steady the compass**, then hold your phone flat after calibrating. Short taps follow the turn. With a steady reading, the near cue sounds at about 5.5°. The green alignment cue within 2° has its own double vibration. Browser feedback depends on the device. Dimashqiya is included as an offline backup for prayer-time adhan. Scheduled sound in Safari or the iPhone Home Screen app needs Salah to stay visible and the browser to allow audio for the session.
