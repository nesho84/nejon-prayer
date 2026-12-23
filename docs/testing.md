# Testing

How Nejon Prayer is tested: Jest for logic and screens, the phone for behaviour. A change is done when both agree.

## Commands

```bash
npm test                                    # the whole suite (silent mode, set in package.json)
npx jest __tests__/utils/datetime-test.ts   # one file
npx jest -t "marks prayer as prayed"        # tests whose name matches
npx jest --coverage                         # with coverage
npx tsc --noEmit                            # types (strict)
npm run lint                                # expo lint over src and __tests__
```

## Jest

- **Setup:** the `jest-expo` preset with `@testing-library/react-native`. `react-test-renderer` stays on the exact `react` version.
- **Layout:** `__tests__/` mirrors `src/`, so `src/store/prayersStore.ts` is tested in `__tests__/store/prayersStore-test.ts`. A test file, when one is needed (see "What to test"), sits at the same path. Files in `src/debug/` get no tests.
- **What to test:** what the user would notice (results, saved data, recovery after a failure), not that a setter sets.
- **What not to test:** what the phone or the debug tools show at a glance: texts, icons, rows, a screen or modal opening, copy and share. This holds for all code, not only screens. A test is needed only for what the phone can't show reliably: rules, the date and the clock, timing and fast taps, rare data, saved data, money, iOS, and logic with a fixed bug behind it.
- **Size:** one test per behaviour; several inputs go into one `it.each` table.
- **Bug fixes:** every bug fix brings the test that would have caught it.
- **Mocks:** mock the phone and the network (native modules, `fetch`), not our own logic. Copy how the neighbouring test files mock a module. For example, a component that ends up importing `expo-audio` gets `jest.mock('@/services/quranAudioService', () => ({ pausePlayback: jest.fn() }))`.
- **Removing a test:** say what it protected and what protects it now. Tests are never deleted or merged automatically.

### Dates

Anything that depends on the date must fix the clock, or it fails on some days of the year (on 1 January, for example):

```ts
beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  jest.setSystemTime(new Date('2026-05-28T12:00:00'));
});
afterEach(() => {
  jest.useRealTimers();
});
```

Mock data keyed by date uses the same fixed day, or `toDateKey()` for "today".

### Running the whole suite on another date

To check that no test depends on today's date, run the suite with a shifted clock. Write a setup file outside the repo:

```js
// dateshift.cjs: moves "now" to AUDIT_NOW, keeps time running
const target = process.env.AUDIT_NOW;
if (target) {
  const RealDate = Date;
  const offset = new RealDate(target).getTime() - RealDate.now();
  class ShiftedDate extends RealDate {
    constructor(...args) { if (args.length === 0) { super(RealDate.now() + offset); } else { super(...args); } }
    static now() { return RealDate.now() + offset; }
  }
  global.Date = ShiftedDate;
}
```

Next to it, write a Jest config with `preset: "jest-expo"`, `rootDir` set to the project, and `setupFiles: ["<path>/dateshift.cjs"]`. Then run:

```bash
AUDIT_NOW=2027-01-01T00:30:00 npx jest --config <path>/jest.dateshift.config.js
```

Worth checking: 1 January morning and just after midnight, 31 December 23:58, a day in Ramadan, and a Friday.

## On the phone

Tests show the logic is right; the phone shows the app is. Every change is tried on the phone, together with the cases that apply to it.

### Setup

- **Use the dev client** (`npx expo run:android`) and Metro (`npx expo start`).
  - Never start Metro with `CI=1`: it turns off file watching, and reloads then serve stale code.
  - If port 8081 is taken, start on a free port.
  - Run `adb reverse tcp:8081 tcp:8081` (and the same for any test proxy port). These are lost when the USB cable reconnects.
- **After an edit, Fast Refresh updates the app.** Don't force-stop it. Settings is a lazy route, so a full reload is the sure way to pick up edits there.
- **Reload without touching the phone:** send `{"version":2,"method":"reload"}` over a WebSocket to `ws://localhost:8081/message`.
- **Audio tests:** a JS reload leaves the old Quran player alive. Before an audio test, restart the app cleanly with `adb shell am force-stop com.nejon.nejonprayer`, then launch it. If the dev launcher shows, pick the running server.
- **App logs:** `adb logcat -s ReactNativeJS`.
- **Finding buttons:** `adb shell uiautomator dump` lists their text and bounds. It never finishes on Home, because the countdown redraws every second.

### The cases to try

| Case | How |
| --- | --- |
| Offline | Wi-Fi and mobile data off. Check the notices, the saved data, Retry (locked with a spinner), and the automatic reload when the internet returns |
| No GPS fix | Airplane mode with location on. Without airplane mode the phone finds a position from cell towers in seconds. A fix that never comes can't be forced on a phone (Google's location ignores `cmd location` test providers). On the emulator it can: `appops set com.android.shell android:mock_location allow`, then `cmd location providers add-test-provider` and `set-test-provider-enabled … true` for `gps`, `network` and `fused`, without a location. Onboarding then shows "position not found" after 30 s (2 minutes offline). Remove the providers afterwards |
| Location off | the phone's location switch off; the app must use the saved place without a second dialog |
| Slow or dropped network | route the app through a local proxy that throttles or cuts the connection to one host (e.g. `api.aladhan.com`). Let plain HTTP pass through, or Metro breaks |
| Closed app | `adb shell am force-stop com.nejon.nejonprayer`, then wait for a notification |
| Alarms | `adb shell dumpsys alarm` lists the planned alarms; count them before and after |
| Fast taps | tap every button that sends a request several times quickly; it must run once |
| Rotation | auto-rotate on, every screen in landscape |
| Language | switch the language, then check long ones (German, Macedonian) and Arabic |
| Typing | type letter by letter, also with another keyboard (Macedonian Cyrillic), not only whole words |
| Fresh setup | the onboarding from the start (on an emulator, or a phone whose data may be lost) |

### Notifications

- **Firing test notifications:** the debug panel's NOTIFICATIONS section (Prayer, Prayer Event and Prayer Reminder) fires them after 10 s. Background the app or close it to test delivery there.
- **The azan:** test it with the volume above 0. With the volume off, no sound plays, so nothing is paused.
- **Testing against the clock:** to test a quote, a Friday or a holiday reminder now, change the trigger time in the code for a moment and put it back afterwards.
- **Forcing a holiday download:** set `fetchedYear` to null for a moment in `useHolidaysSync`.

### Location and travel

- **The phone:** its GPS can't be faked; Google Play services ignore adb test providers.
- **The emulator:** `adb emu geo fix <lon> <lat>` works only while Google Maps is open on it.
- **Release builds on the emulator:** a release build has its JS embedded and ignores Metro. Install a dev client to test new code there.

### Before calling a change done

1. `npx tsc --noEmit` and `npm run lint` are clean.
2. For a behaviour change, `npm test` passes, with a test for the new behaviour. A rename needs only step 1.
3. The whole repo has been searched for every renamed or removed name.
4. The change has been tried on the phone, with the failure cases that apply.
5. iOS has been checked in the code, or is stated as untested.
6. Known weaknesses have been reported first.
