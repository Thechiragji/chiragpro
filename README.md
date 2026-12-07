# Chirag Hebit Tracker v3.0.0 — Android source project

This is an upgraded source package, not an APK/AAB. Existing branding, application ID `com.suparsh.chirag.hebittracker` and localStorage key `chirag_hebit_v2` are preserved. The original single-page application is in `www/index.html` (Capacitor expects that path).

## Build on a computer
Install Node.js 22+, Android Studio with Android SDK 36, JDK 21. Open this directory in a terminal:

```sh
npm install
npm test
npx cap add android
npx cap sync android
npx cap open android
```

If the android directory already exists, skip `cap add`. Check `android/variables.gradle` for `compileSdkVersion = 36` and `targetSdkVersion = 36`. In `android/app/build.gradle`, set `versionName` to `3.0.0` and a `versionCode` greater than any previously uploaded build (e.g. 3 for a new project). Use Android Studio Run with a physical device or emulator. Native dependency installation and compilation were not verified in the delivery environment; resolve any build errors before release.

## What changed
- File-based backup: Android share sheet (Filesystem cache + Share), browser file download, import using file picker; collapsed legacy text import.
- Validation before replacing data; confirmation on restore. Backup contains private data in plaintext; store it securely. Import resets any active focus timer instead of replaying it. Imported demo data is not a substitute for a real backup.
- Demo mode keeps a separate real-data snapshot when existing habits are present. Export your real backup before entering demo mode. Restore or delete-all intentionally discards any hidden demo snapshot.
- Reminder rescheduling after archive/restore/delete, including removing old reminders when no habits remain. Device permissions and Android battery behavior still need testing.
- Timer uses remaining goal duration when opened from a habit and prevents changing the active linked habit during a running session. Focus credit is assigned to the date the timer was due to finish.
- Today-incomplete habits count toward completion rates; minor accessibility/layout improvements; Capacitor 8 dependencies and proper www layout.

## Test status
`npm test` passed JS syntax, web directory, and isolated logic tests (tracking, persistence mock, rates, legacy/new backups, invalid backup rejection, style sanitization, timer time and demo snapshot). Real browser navigation was blocked by the environment, so browser UI and Android native tests were not completed. The previous app had no language selector in the supplied source; full English/Hindi/Hinglish localization is not implemented in this version. No cloud sync or user accounts.

## Before publishing
1. Test onboarding, all navigation, small and large screen layouts, dark/light, habit types, editing/deleting, swipe, statistics, midnight rollover, timer with the app backgrounded/killed, notification permissions and reminder timing, file export/share and import, corrupted backup, demo isolation, reinstall/upgrade.
2. Create launcher and notification icons (Android Studio Image Asset), 512×512 store icon, 1024×500 feature graphic and screenshots of the actual tested app. Assets are not supplied here.
3. Host and review `store/privacy-policy.html` at a public HTTPS URL. Replace placeholder contact; confirm privacy and Data Safety against the final binary, SDKs, Android OS backup behavior and Play policy. Check whether Android automatic backup should be disabled in the manifest for this privacy model; do not claim device-only storage unless verified.
4. Sign via Android Studio > Build > Generate Signed Bundle / APK > Android App Bundle. Use your own upload key, protect and back it up. Output is generally `android/app/release/app-release.aab`. No signing secrets are included.
5. Complete Play Console listing, Data Safety, target audience, content rating and applicable testing/review steps. See https://support.google.com/googleplay/android-developer/answer/11926878 for target SDK policy. Production approval is not guaranteed.

## Preview
Open `www/index.html` in a browser or serve it locally (e.g. `python -m http.server 8080 -d www`). Android-only notifications and sharing will not run in a regular browser.
