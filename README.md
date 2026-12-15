# Nejon Prayer

A React Native / Expo app for Muslim daily practice: prayer times and notifications, prayer tracking, the Quran with translations and audio, the Qibla, Tesbih, guides, Ramadan and Islamic holidays. Available in English, German, French, Albanian, Bosnian, Macedonian, Turkish and Arabic.

Android is released on Google Play; iOS is not released yet.

## Features

- **Prayer times:** downloaded once a year from [aladhan.com](https://aladhan.com/prayer-times-api) and kept on the phone, so they work offline. The calculation method follows the country.
- **Prayer notifications:** one per prayer, each with on/off, an early or late offset and its own azan. Optional: Imsak, sunrise, a Friday reminder, holiday reminders and a daily quote. "Prayed" and "Later" work from the notification.
- **Prayer tracking:** mark each prayer as prayed; progress, days in a row and a history of 403 days.
- **Quran:** Arabic text with transliteration, translations per surah from [alquran.cloud](https://alquran.cloud/api), recitation that keeps playing in the background, saved ayahs and reading position.
- **Qibla:** a compass to Mecca, corrected for screen rotation and true north.
- **Extras:** Tesbih counter, Abdesi and Namazi guides, the Namazi table, Ramadan (countdown, tips, voluntary fasts, iftar duas), Islamic holidays, quotes, Supporter and About.
- **Settings:** language, theme and surface colour, azan volume, vibration, snooze, the special notifications and the location.

## Tech stack

| Area | Used |
| --- | --- |
| Framework | Expo SDK 58, React Native 0.88, React 19.3, TypeScript (strict), React Compiler |
| Navigation | Expo Router (file-based routes in `src/app/`) |
| State | Zustand, saved to MMKV |
| Notifications | `react-native-notify-kit` (exact alarms, action buttons) |
| Audio | `expo-audio` (Quran), `react-native-sound` (azan) |
| Location and sensors | `expo-location`, `expo-sensors` |
| Ads and purchases | AdMob (`react-native-google-mobile-ads`), Google Play Billing (`expo-iap`) |
| Errors | Sentry (init only) |
| Tests | Jest (`jest-expo`) and React Native Testing Library |
| Builds and updates | local Gradle builds, EAS Build for production, EAS Update (OTA) |

## Project structure

```
index.ts         # entry + the notification handler for a closed app
src/
├── app/         # screens (Expo Router): (tabs), (sheets), (onboarding), extras/, quran/
├── components/  # shared parts
├── constants/   # colours, styles, fonts, links, sounds; translations/ for the 8 languages
├── debug/       # the debug panel (also in release, opened from About)
├── hooks/       # use…Sync app-wide effects, useNextPrayer
├── plugins/     # config plugins: release signing, Android resources
├── services/    # outside APIs and phone features
├── store/       # Zustand stores
├── types/
└── utils/       # pure helpers
__tests__/       # mirrors src/
assets/          # Quran JSON, fonts, icons, images, azan sounds
```

The full tree and how the parts work together are in [docs/architecture.md](docs/architecture.md).

## Prerequisites

- Node.js and npm
- Android Studio with the SDK and an emulator, or an Android phone with USB debugging
- Java JDK 17+
- ADB in the terminal (`adb devices`)
- Virtualization enabled in BIOS/UEFI (for the emulator)

## Quick start

```bash
npm install
npx expo run:android   # build and install the dev client (first time, and after native changes)
npx expo start         # Metro; the dev client connects to it
```

Most of the app uses native modules, so it needs the dev client: Expo Go isn't enough.

```bash
npm test               # Jest
npx tsc --noEmit       # types
npm run lint           # lint
```

## Builds and releases

```bash
npx expo prebuild --clean   # regenerate android/ after a change to app.json or a native package
npm run build:apk           # signed release APK, for a phone or testers
npm run build:aab           # signed release AAB, for Play Console
eas build --profile production --platform android   # production build for Play
```

Before a release, check for Expo and package updates. Versions, signing, OTA updates and the full checklist are in [docs/release.md](docs/release.md).

## Docs

| File | What's in it |
| --- | --- |
| [docs/roadmap.md](docs/roadmap.md) | Bugs to investigate, later work, future features |
| [docs/architecture.md](docs/architecture.md) | Project structure, stores, sync hooks, APIs, notifications, audio, auto modals, ads, Supporter, known issues |
| [docs/standards.md](docs/standards.md) | Rules for new code: folders, naming, components, state, errors, interface, languages; what stays as it is on purpose |
| [docs/testing.md](docs/testing.md) | Jest conventions, date-safe tests, testing on the phone |
| [docs/release.md](docs/release.md) | Before a release, builds, signing, versions, OTA updates, Sentry, permissions, package updates, build errors |
| [CLAUDE.md](CLAUDE.md) | Working notes for Claude Code, and how we work |
| [.claude/skills/nejon-design/SKILL.md](.claude/skills/nejon-design/SKILL.md) | The design system |
