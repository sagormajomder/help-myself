# Help Myself

**Help Myself** (`com.sagormajomder.helpmyself`) is a local-first, ad-free focus timer, routine scheduler, and exact-alarm companion built with **Expo SDK 58**, **React Native**, and **Expo Router**.

It helps users structure deep work and study sessions through recurring daily time-range profiles, schedule-free net-focus duration profiles, and a quick standalone timer—complete with Android exact background alarms, bilingual English & Bengali (`বাংলা`) voice alerts, offline SQLite analytics, portable `.json` backups, and optional private Google Drive `appDataFolder` sync.

---

## Key Features

- **Three Focus Modes**
  - **Daily Schedule (`time_range`):** Configure daytime or overnight windows (e.g., `10:00 AM – 5:00 PM` or `8:00 PM – 2:00 AM`), active weekdays, focus interval, and rest duration.
  - **Focus Duration (`duration`):** Set a total net-focus target (1 min – 24h) without clock-window or weekday restrictions; breaks are scheduled automatically between focus cycles until the net goal is reached.
  - **Individual Timer:** One-off countdown timer (`1 – 720` min) with no rest phase.
- **Starter Presets:** Pre-populated with **Office Focus** (`60/5`), **Pomodoro** (`25/5`), **Deep Study** (`45/10`), and **Night Study** (`30/5`).
- **Auto-Continue & Manual Modes:** Automatically advance through focus/rest transitions, or pause at each transition for manual acknowledgment (`Start Rest`, `Snooze +5m`, `Skip Rest`, `Start Focus`) in-app or directly from notification actions.
- **Exact Alarms & Background Bilingual Voice (`EN` / `বাংলা`):**
  - Uses `expo-notifications` with `delivery: 'alarmClock'` (`AlarmManager.setAlarmClock()`) and `SCHEDULE_EXACT_ALARM` on Android.
  - Speaks live cumulative totals in foreground via `expo-speech` and on Android locked/killed screens via the custom config plugin [`plugins/with-background-tts.js`](plugins/with-background-tts.js) (`FocusNotificationsService` + `FocusPresentationDelegate` + `FocusTtsSpeaker`).
- **Offline Analytics & Streaks:** Local SQLite database (`help_myself.db`) tracking daily focus totals, completed cycles, 7-day interactive bar chart, recent session logs, and daily streaks.
- **Privacy-First Backup & Sync:**
  - **Guest Mode:** Full offline functionality with no account required.
  - **Portable JSON Backup:** Export to device storage (Android SAF / iOS Files), share via OS Share Sheet, and import (`Merge` or `Replace`).
  - **Optional Google Drive Sync:** Uses `@react-native-google-signin/google-signin` and Google Drive v3 `appDataFolder` (`help-myself-cloud-v1.json`) with conflict resolution, tombstones for deleted profiles, and one-tap **Delete Cloud Backup & Disconnect**.
- **Personalization & Accessibility:** Full English & Bengali UI, `System` / `Light` / `Dark` themes, interactive 5-step Welcome Tour / App Guide, and an in-app bilingual Privacy Policy screen.

---

## Tech Stack

- **Framework:** Expo `~58.1.1`, React Native `0.88.1`, React `19.3.0`, TypeScript `~6.0.3`
- **Navigation:** `expo-router` (`~58.0.34`) with native tabs on iOS/Android and custom web tab bar
- **Storage & Backup:** `expo-sqlite` (SQLite + `kv-store`), `expo-file-system`, `expo-document-picker`, `expo-sharing`
- **Alarms, Audio & Voice:** `expo-notifications`, `expo-audio`, `expo-speech`, `expo-haptics`, custom Android config plugin (`plugins/with-background-tts.js`)
- **Cloud Auth & Sync:** `@react-native-google-signin/google-signin` + Google Drive REST API v3 (`drive.appdata`)
- **UI & Animation:** `react-native-reanimated`, `react-native-svg`, `expo-image`, `expo-symbols`

---

## Project Structure

```text
.
├── app.json                          # Expo configuration, plugins, permissions, R8/ProGuard build properties
├── eas.json                          # EAS Build profiles (development, preview, production)
├── plugins/
│   └── with-background-tts.js        # Android native config plugin for locked-screen TTS alerts
├── src/
│   ├── app/
│   │   ├── _layout.tsx               # Root Theme/Focus/AuthSync providers & Stack navigator
│   │   ├── privacy.tsx               # In-app bilingual Privacy Policy screen
│   │   └── (tabs)/
│   │       ├── _layout.tsx           # Native bottom tabs (Today, Schedule, Stats, Settings)
│   │       ├── _layout.web.tsx       # Web top pill navigation
│   │       ├── index.tsx             # Today dashboard (TimerRing, modes, controls, timeline)
│   │       ├── schedule.tsx          # Profile builder (Daily Schedule & Focus Duration)
│   │       ├── stats.tsx             # 7-day bar chart, streaks & SQLite session logs
│   │       └── settings.tsx          # Theme, language, alarms, Google Sync, JSON backup, Guide, Privacy
│   ├── components/                   # Reusable UI (TimerRing, AlarmModal, WelcomeCarousel, AuthGate, etc.)
│   ├── constants/                    # Theme palette & synced in-app Privacy Policy content
│   ├── context/                      # FocusContext, AuthSyncContext, ThemePreferenceContext
│   ├── i18n/                         # English & Bengali translations and speech text formatters
│   ├── services/                     # SQLite storage, notifications, audio, TTS, Google Auth, Drive sync, backup
│   ├── types/                        # TypeScript interfaces for focus & auth/sync models
│   └── utils/                        # Schedule slot calculator, backup/sync merge utils, haptics
├── assets/
│   ├── images/                       # App icons, adaptive icons, notification icon, optimized WebP illustrations
│   ├── sounds/                       # Focus/rest chimes and iOS voice notification clips
│   ├── expo.icon/                    # iOS layered icon configuration
│   └── play-store-listing/docs/      # Google Play Store descriptions, Data Safety & policy docs
├── landing-page/                     # Static marketing site & hosted Privacy Policy (excluded from EAS builds)
└── scripts/                          # Schedule and backup/sync assertion test scripts
```

---

## Getting Started

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Configure environment (iOS only)**

   Copy `.env.example` to `.env.local` if building for iOS and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. Android uses the native Android OAuth 2.0 Client (package name + SHA-1) and requires no `.env` client ID.

3. **Start the development server**

   ```bash
   npx expo start
   ```

   > **Note:** Native modules (`expo-notifications`, `expo-sqlite`, `@react-native-google-signin/google-signin`, and `plugins/with-background-tts.js`) require a **development build** (`npx expo run:android` or `eas build --profile development`) rather than Expo Go.

---

## Verification & Build Commands

```bash
# TypeScript typecheck
npx tsc --noEmit

# Lint
npx expo lint

# Expo dependency & config diagnostics
npx expo-doctor

# EAS Production Android App Bundle (.aab)
npx eas-cli@latest build --platform android --profile production
```

For Google Play Store submission docs, Data Safety answers, and the Play App Signing SHA-1 checklist, see [`assets/play-store-listing/docs/`](assets/play-store-listing/docs/).
For the static website and hosted Privacy Policy, see [`landing-page/`](landing-page/).
