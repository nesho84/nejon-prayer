# Nejon Prayer

A React Native / Expo app for Muslim daily practice: prayer times and notifications, prayer tracking, the Quran with translations and audio, the Qibla, Tesbih, guides, Ramadan and Islamic holidays. Available in English, German, French, Albanian, Bosnian, Macedonian, Turkish and Arabic.

Expo SDK 58, React Native 0.88, React 19.3. Android is released on Google Play; iOS is not released yet.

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

## Docs

| File | What's in it |
| --- | --- |
| [docs/roadmap.md](docs/roadmap.md) | How we work, where we are, open decisions, what stays as it is on purpose, future features |
| [docs/architecture.md](docs/architecture.md) | Project structure, stores, sync hooks, APIs, notifications, audio, auto modals, ads, Supporter |
| [docs/standards.md](docs/standards.md) | Rules for new code: folders, naming, components, state, errors, interface, languages |
| [docs/testing.md](docs/testing.md) | Jest conventions, date-safe tests, testing on the phone |
| [docs/release.md](docs/release.md) | Builds, signing, versions, OTA updates, Sentry, permissions, package updates, build errors |
| [CLAUDE.md](CLAUDE.md) | Working notes for Claude Code, including the known issues |
| [.claude/skills/nejon-design/SKILL.md](.claude/skills/nejon-design/SKILL.md) | The design system |
