# Builds and releases

How to build, sign, version and ship Nejon Prayer, and how to keep its packages up to date.

## Build modes

| Mode | Hot reload | Native modules | Use |
| --- | --- | --- | --- |
| Expo Go | yes | no | quick JS checks only |
| Dev client | yes | yes | daily development |
| Local release APK/AAB | no | yes | testing release behaviour, Play upload |
| EAS build | no | yes | production builds for the stores |

Tip: turn on Quick Boot in the AVD Manager and keep emulators on an SSD; they start much faster.

### Expo Go

```bash
npx expo start   # then press 'a'
```

Native modules (`react-native-mmkv`, `react-native-notify-kit`, `react-native-nitro-modules`, sensors) don't work in Expo Go, so most of the app doesn't either.

### Dev client

```bash
npx expo prebuild --clean   # regenerate android/ (after native config changes)
npx expo run:android        # build the debug APK and install it
npx expo start              # Metro; the dev client connects to it
```

- Rebuild with `npx expo run:android` only when native code or config changes. JS changes reach the phone through Fast Refresh.
- Manual install: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

### Local release build (signed like EAS)

```bash
npm run build:aab   # AAB for Play Console
npm run build:apk   # APK for a phone or testers
```

| Command | Output | Use |
| --- | --- | --- |
| `build:aab` | `android/app/build/outputs/bundle/release/app-release.aab` | Play upload (Play takes only AABs) |
| `build:apk` | `android/app/build/outputs/apk/release/app-release.apk` | `adb install -r <apk>`, testers |

- **What they run:** both run `scripts/build-release.js`, which does `expo prebuild --clean` and then Gradle (`bundleRelease` / `assembleRelease`), with `.env.local` loaded if present.
- **No tokens are needed.** Prebuild asks before going on if there are uncommitted changes.
- **Build and install in one step:** `npx expo run:android --variant release`.
- **Switching a phone between key types:** the dev client is signed with the debug key and release builds with the upload key. Android won't update an app signed with another key, so switching a phone between them needs `adb uninstall com.nejon.nejonprayer` first, which deletes the app data. The Play version is signed by Google, so it needs an uninstall too.
- **Live ads:** a local release build shows live ads, so don't tap them (see [CLAUDE.md](../CLAUDE.md), "Ads (AdMob)").

### EAS build (production only)

Test builds run locally. EAS is used only for production builds.

```bash
npm install -g eas-cli
eas login
eas build --profile production --platform android   # .aab for Play
```

`eas.json` also has `development`, `release-apk`, `preview`, `ios-sim` and `ios-device` profiles. Each profile has its own update channel.

## Signing

Local release builds are signed with the same **upload key** as EAS, so Play accepts AABs built on this PC. The key exists in three places: Expo's servers (for `eas build`), this project folder (for local builds) and a personal backup.

| File | Holds | Git |
| --- | --- | --- |
| `credentials.json` | keystore path, alias, passwords | ignored |
| `credentials/android/keystore.jks` | the upload key | ignored |

**One-time setup** (interactive, in a terminal):

```bash
eas credentials -p android
# → production → "credentials.json: Upload/Download credentials between EAS servers and your local json"
# → "Download credentials from EAS to credentials.json"
```

**How it works:** `src/plugins/withReleaseSigning.js` adds a block to the generated `android/app/build.gradle` that reads `credentials.json` at build time, so no password is copied into generated files. Without the file (on EAS, for example) nothing changes. `eas.json` keeps the default `credentialsSource: "remote"`.

**Check a build's signature.** The SHA-1 must match Play Console → Test and release → App integrity → **Upload key certificate** (not the App signing key, which is Google's).

```powershell
keytool -printcert -jarfile android\app\build\outputs\bundle\release\app-release.aab
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\37.0.0\apksigner.bat" verify --print-certs android\app\build\outputs\apk\release\app-release.apk
```

APKs use the v2/v3 signature scheme, which `keytool` can't always read, so check APKs with `apksigner`.

**Rules:**
- Never commit `credentials.json` or the `.jks`. Keep a backup in a password manager.
- If the upload key is reset, update both copies: the local files, and EAS through `eas credentials` → "Upload credentials from credentials.json to EAS".
- A lost upload key can be recovered: Play App Signing lets Google reset it (72-hour wait).

## Before a release

1. **Check for updates, every time:**
   - `npx expo install --check` lists Expo and the packages Expo pins whose versions moved. Expo's patch releases bring fixes; take them with `npx expo install --fix`.
   - `npm outdated` lists the rest. Update them by the rules in "Dependency Update Workflow" below.
   - Then `npx expo-doctor`.
2. **Checks:** `npx tsc --noEmit`, `npm run lint` and `npm test`.
3. **If anything native changed** (a package with native code, `app.json`): `npx expo prebuild --clean`, a new dev build and a test on the phone.
4. **Version and build number:** see "Versions".
5. **Then a new dev build, every time:** `npx expo prebuild --clean` and `npx expo run:android`. The bump changes `app.json`, so `android/` and the phone's dev client still have the old version until they are built again. Test on the phone; debug panel → App → **Running Update** must show the new `version` and `build`.

## Versions

- **Version:** a patch bump that rolls over after 9 (2.3.9 → 2.4.0).
- **Build number:** `versionCode` (Android) and `buildNumber` (iOS) go up by 1 for every store build and are always equal.
- **One commit,** "New Version X (code)", changes `app.json`, `package.json` and package-lock's own two version fields. It goes through a PR like any change; after the merge, add an annotated tag X to that commit on `develop`.
- `eas.json` uses `appVersionSource: "local"`, so EAS takes these numbers from `app.json`.
- **OTA updates don't change** the version or the build number.

## OTA updates (EAS Update)

`expo-updates` checks for an update on start (`checkAutomatically: "ON_LOAD"`) and applies it on the next start. Only JS and assets can change this way. To get a new OTA on a test phone, force-stop the app and open it twice: the first start downloads it, the second runs it. Swiping the app away from recents isn't enough, because the phone can keep it running.

- **The runtime version** follows the app version (`runtimeVersion.policy: "appVersion"`). An update reaches only installs of the same version.
- **Publish only to a version that is live on Play.** A git tag doesn't mean a version is released; check Play Console first.
- **No mid-session reload:** nothing reloads the app while it's open, because that would restart onboarding, a modal or a purchase.
- **Native changes** (packages, permissions, plugins, `app.json` native config) need a new build.

### Channels (configured in `app.json` + `eas.json`)

| Channel | Purpose |
|---|---|
| `production` | Live store builds |
| `preview` | Internal QA builds |
| `development` | Dev client builds |
| `release-apk` | Internal release APKs |
| `ios-sim` | iOS simulator builds |
| `ios-device` | iOS device builds |

### Publishing an Update

> Do **not** bump `version` or `versionCode` for OTA — those are for store releases only.

An OTA changes no version files, so it gets no commit of its own: it is the last commit plus a tag.

1. **Everything is merged and `develop` is pulled.** The PRs for the OTA are merged, and you are on `develop` with `git status` clean: EAS saves the commit that is checked out, and with uncommitted changes that commit isn't the shipped code.
2. **Tag the latest commit** with the OTA's text and push the tag:

   ```bash
   git tag -a 2.4.3-ota1 -m "fix: description"
   git push origin 2.4.3-ota1
   ```

   The count starts at `ota1` for each version (`2.4.3-ota2` next, `2.4.4-ota1` after the next store release). `git tag -l "2.4.3-*"` lists the OTAs of a version, `git show 2.4.3-ota1` its date, message and code.

3. **Publish** with the same text (`--environment` is required with `--non-interactive`):

   ```bash
   # All platforms
   eas update --branch production --platform all --environment production --message "fix: description"

   # Android only
   eas update --branch production --platform android --environment production --message "fix: description"
   ```

On a phone, debug panel → App → **Running Update** shows `Store build`, `OTA` and the update's date (match it with the OTA's git tag), or `Dev`. A tap shows the version, the build, and under `OTA` the running one, the next one (downloaded: applies on the next start), the last check and any error.

### Setup (one-time)

```bash
npm install -g eas-cli
eas login
npx expo install expo-updates
eas update:configure         # injects updates.url and runtimeVersion into app.json
eas channel:create production
```

## Error tracking (Sentry)

Sentry runs in its minimal form: only `Sentry.init` in `src/app/_layout.tsx` (`enabled: !__DEV__`), plus `Sentry.captureException` for unexpected errors.

- **What it catches:** crashes, meaning uncaught JS errors and native crashes (`init` starts the native SDK too). It can't catch a crash before JS has loaded.
- **Releases:** events are grouped by release, read from the installed app (`com.nejon.nejonprayer@<version>+<code>`).
- **What's not reported:**
  - Expected conditions: location off, offline or timeouts, server errors (HTTP 5xx).
  - These are matched by error **message**, because release builds minify class names.
  - The background handlers in `index.ts` don't use Sentry at all.
- **No config plugin, Metro wrapper, `Sentry.wrap` or auth token.** Builds (local, EAS, OTA) need nothing from Sentry.
- **No source maps or ProGuard mappings are uploaded,** so stack traces stay minified. Messages stay readable, and that's usually enough.
  - To get readable traces back, add three things: the `@sentry/react-native/expo` plugin in `app.json`, `getSentryExpoConfig` in `metro.config.js`, and a `SENTRY_AUTH_TOKEN` (in `.env.local` and as an EAS secret).

The Metro "router-store … rore.js" warning and the Sentry upgrade rule are in [roadmap.md](roadmap.md), "Known and accepted".

## Android permissions

| Permission | Why |
| --- | --- |
| `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` | the position for prayer times and the Qibla |
| `POST_NOTIFICATIONS` | prayer notifications |
| `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` | notifications at the exact minute (Android 12+) |
| `FOREGROUND_SERVICE` / `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Quran audio in the background |
| `WAKE_LOCK` | keeps the phone awake while audio plays |
| `VIBRATE` | notification vibration |
| `MODIFY_AUDIO_SETTINGS` | azan volume |
| `INTERNET` / `ACCESS_NETWORK_STATE` | the APIs and the internet status |

- **Battery optimization:** the app checks it (`notifee.isBatteryOptimizationEnabled()`) and can ask the user to turn it off, which some phone makers need for exact alarms.
- **Permissions added by packages:** they can list permissions the app never asks for.
  - Removed in `app.json`: microphone (`expo-audio`: `recordAudioAndroid: false`) and physical activity (`expo-sensors`: `blockedPermissions`). Accelerometer, magnetometer and device motion need no permission.
  - Kept: drawing over other apps (`SYSTEM_ALERT_WINDOW`, Expo's template). It isn't in the app's permission list; Android shows it under special app access.
  - After adding a package, check the release manifest for new permissions, and block the unused ones with `blockedPermissions` (then `npx expo prebuild --clean`).

## Logs

```bash
adb logcat -c                                  # clear
adb logcat -s ReactNativeJS                    # the app's console output
adb logcat *:S ReactNative:V ReactNativeJS:V   # React Native only
adb logcat -v time *:E *:F                     # errors with time
```

iOS: Xcode → Window → Devices and Simulators → View Device Logs.

## Common build errors

### `Unable to delete file '...classes.jar'` (Windows file lock)

```
Execution failed for task ':expo-modules-core:bundleLibCompileToJarDebug'.
> Unable to delete file '...\classes.jar'
```

A Gradle daemon or Java process still holds a file from an earlier build.

```bash
cd android && ./gradlew --stop && cd ..
taskkill /F /IM java.exe        # in a normal terminal, not Git Bash
npx expo run:android
```

## Dependency Update Workflow

### Workflow A — Careful (recommended for native-heavy projects)

```bash
# 0. Backup
git add . && git commit -m "Backup before update"

# 1. Check outdated
npx ncu --dep dev   # devDependencies only
npx ncu             # all packages

# 2. Update devDependencies (safe)
npx ncu --dep dev -u && npm install

# 3. Update native packages — patch/minor only
npm install @react-native-picker/picker@latest   # example

# 4. Clear caches and verify
rm -rf node_modules android package-lock.json
npm cache clean --force
npm install
npx expo-doctor
npx expo start -c
```

> If `SocketTimeoutException` on Metro connect: `npx expo start -c --tunnel`

### Workflow B — Expo-first (simpler)

```bash
# 0. Backup
git add . && git commit -m "Backup before update"

# 1. Update all packages
npx npm-check-updates -u && npm install

# 2. Let Expo fix compatibility
npx expo-doctor
npx expo install --check

# 3. Clear caches
rm -rf node_modules android package-lock.json
npm cache clean --force
npm install && npx expo start -c
```

If a package causes `expo-doctor` errors and you want to pin it, add to `package.json`:

```json
"expo": {
  "install": {
    "exclude": ["@react-native-picker/picker"]
  }
}
```

### Rules of Thumb

| Package Type | Update Rule |
|---|---|
| DevDependencies | Update freely |
| Pure JS packages | Update freely |
| Native/community packages | Minor/patch only — test builds |
| Expo SDK & core | `npx expo upgrade` only — never via npm |

**Ads (`react-native-google-mobile-ads`) stay on 17.4.0**, the same as Tasker. A newer version once had to be rolled back (a Kotlin mismatch with `play-services-ads`), and 17.5+ brings new native SDKs. Update it only on its own, with a dev build and a check of the banner and the consent form.

### Monthly Checklist

1. Backup
2. Update devDependencies
3. Update JS-only runtime libs
4. Update native packages carefully (minor/patch)
5. Clear caches & run `expo-doctor`
6. Test dev client + release build
7. Upgrade Expo SDK when ready (`npx expo upgrade`)
