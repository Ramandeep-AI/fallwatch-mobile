<p align="center">
  <img src="assets/images/icon.png" width="96" alt="FallWatch Mobile icon" />
</p>

# FallWatch Mobile

[![ci](https://github.com/Ramandeep-AI/fallwatch-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/Ramandeep-AI/fallwatch-mobile/actions/workflows/ci.yml)

Caregiver companion app for the [FallWatch platform](https://github.com/Ramandeep-AI/fallwatch-platform):
see the monitored person's status at a glance, get notified seconds after a
fall, and acknowledge alerts from your phone.

Final stage of a three-repo pipeline:

```
ai-fall-detection-prototype        fallwatch-platform              fallwatch-mobile
(vision model on the camera)  →  (FastAPI + PostgreSQL on AWS)  →  (this app, in the
                                   ↓ dashboard  ↓ email            caregiver's pocket)
                                   ↓ Expo push service  ─────────→  📱 buzz
```

## What it does

- **Live status board** — green "All clear" flips to a red **FALL DETECTED**
  card (location, resident, elapsed time) within one 15-second poll of a
  detection, plus headline metrics and a 14-day falls trend chart.
- **Alerts with one-tap acknowledge** — open alerts first with response-time
  tracking; a fall notified through several channels (console, email, push)
  is grouped into a single alert and acknowledged as one.
- **Event history** — infinite-scroll feed of every detection with per-room
  and falls-only filters, and a detail view per event.
- **Notifications** — a local notification fires as soon as the app's poll
  discovers a new fall (works in Expo Go); with an EAS project configured,
  the device registers for **remote push** and the platform's
  `ExpoPushNotifier` channel reaches it even when the app is closed.

## Stack

Expo SDK 54 (React Native 0.81) · TypeScript · expo-router · TanStack Query ·
expo-secure-store · expo-notifications · react-native-svg · Jest + GitHub Actions

## Run it (Expo Go)

```bash
npm install
npx expo start
```

Scan the QR code with your phone's camera (opens in Expo Go). The pairing
screen comes prefilled with the public FallWatch demo server — tap **Connect**.

The API key is only needed for write actions (acknowledging alerts,
registering for push) and is stored in the device keychain via
`expo-secure-store`. Nothing is hardcoded in the source.

## Remote push setup

Local notifications need no setup. For remote push (app closed):

1. `npx eas init` — adds the EAS `projectId` the token API requires.
2. Pair with an API key; the app registers its Expo push token with
   `POST /api/v1/push-tokens` automatically.
3. The platform then fans out fall alerts through Expo's push service
   alongside its other channels.

Note: remote push does not run inside Expo Go on Android (SDK 53+) — use a
development build (`npx expo run:android`) or an iOS device.

## Web development

Browsers enforce CORS and the FallWatch API doesn't send CORS headers, so use
the bundled proxy when developing in a browser (native builds don't need it):

```bash
npm run proxy   # http://localhost:8010 -> demo API
npm run web     # then pair with: http://localhost:8010
```

## Tests

```bash
npm test            # Jest unit tests (API client, date/format helpers)
npm run typecheck   # tsc --noEmit
```

Both run in CI on every push.

## Notes

- The demo server intentionally speaks plain HTTP with synthetic, read-only
  data (see the platform README). Expo Go permits cleartext HTTP in
  development; a standalone build would need an ATS/cleartext exception or,
  better, TLS on the server.
- Roadmap and milestone history: [docs/PLAN.md](docs/PLAN.md).
