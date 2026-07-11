# FallWatch Mobile — Companion App Plan

*Created 2026-07-11. Target: a caregiver's mobile app for the FallWatch platform, as the
third pillar of the KTP portfolio (model → platform → phone).*

## 1. Goal and positioning

A small, polished **React Native (Expo) app for caregivers**: see the monitored person's
status at a glance, get a notification on their phone seconds after a fall, and
acknowledge the alert from the lock screen. It completes the FallWatch story end-to-end:

```
Camera + detection model → FastAPI (REST) → PostgreSQL
                               ↓                    ↓
                    Streamlit dashboard      📱 FallWatch Mobile
                    (facility overview)      (caregiver's pocket)
```

**Why it earns its place in the portfolio (KTP lens):**
- Adds a second language/stack (TypeScript/React Native) to a GitHub profile that is
  currently 100% Python — evidence of range, not just depth.
- The demo becomes visceral: in the existing 55-second video the dashboard turns red;
  in the new cut, *a phone buzzes*. That is the moment a non-technical KTP panel member
  understands the product.
- Reuses everything from the 2021 uni app (navigation, forms, async data) on a modern
  stack, so the CV line "React Native" is backed by something current and alive.

**Non-goals:** feature parity with the dashboard, video streaming, multi-tenant auth,
app-store distribution. This is a focused demo app, not a product.

## 2. What exists today (verified 2026-07-11)

- Backend deployed live on AWS EC2 + RDS: `http://13.135.223.53:8000` (API),
  `:8501` (dashboard). Plain HTTP, synthetic read-only data.
- REST API (`backend/main.py`): reads are public; writes (`POST /events`,
  `POST /alerts/{id}/acknowledge`, `DELETE /events/{id}`) require `X-API-Key`.
- Pluggable notification channels (`backend/notifications.py`): console + email,
  two-method interface (`is_configured` / `send`) — designed for exactly this kind of
  extension.
- 19 pytest tests, GitHub Actions CI, Alembic migrations, MIT licence.

### Endpoints the app will consume

| Screen | Endpoint(s) |
|---|---|
| Pairing / health | `GET /api/v1/health` |
| Home dashboard | `GET /api/v1/stats/summary`, `GET /api/v1/stats/daily`, `GET /api/v1/alerts?acknowledged=false` |
| Alerts | `GET /api/v1/alerts`, `POST /api/v1/alerts/{id}/acknowledge` *(API key)* |
| Events | `GET /api/v1/events` (pagination + filters), `GET /api/v1/events/{id}` |
| Devices (filter picker) | `GET /api/v1/devices` |
| Push registration (new) | `POST /api/v1/push-tokens` *(to be built, M5)* |

## 3. Tech stack

| Concern | Choice | Rationale |
|---|---|---|
| Framework | **Expo SDK 54 (managed) + TypeScript** | Current SDK; TS is the hiring signal |
| Navigation | **expo-router** (file-based, tabs) | Modern default; replaces the 2021 stack/tab boilerplate |
| Server state | **TanStack Query v5** | Polling (`refetchInterval`), caching, optimistic acknowledge — all built in |
| Secrets on device | **expo-secure-store** | Server URL + API key live in the keychain, never in code |
| Notifications | **expo-notifications** | Local notifications first (M4), Expo Push service later (M5) |
| Charts | `react-native-svg` (hand-rolled mini bar chart) | One small chart; avoid a heavy chart lib |
| Lint/format/tests | eslint + prettier + jest-expo (API client unit tests) | Mirrors the platform repo's CI discipline |

**Deliberately excluded:** Redux (unnecessary), Firebase (nothing to add), maps,
react-native-elements (superseded; plain components + a small design token file).

## 4. Screens (4 + detail)

1. **Pairing** (first launch): enter server URL (prefilled with the demo IP) + optional
   API key → `GET /health` to verify → store in SecureStore. Framed as "pair with your
   FallWatch server", which is honest about the single-key auth model.
2. **Home**: status card (green "All clear" / red "FALL DETECTED" when an
   unacknowledged alert exists — mirrors the dashboard's live panel), headline metrics
   from `stats/summary`, 14-day falls mini-chart from `stats/daily`. Polls every 15 s
   while foregrounded; pull-to-refresh.
3. **Alerts** (tab): unacknowledged first with elapsed-time counter, one-tap
   **Acknowledge** (optimistic update, rolls back on failure, disabled when no API key
   is stored), acknowledged history below with response times.
4. **Events** (tab): infinite-scroll feed (`limit/offset` pagination), filter chips
   (event type, device). Row → **Event detail**: confidence, device, location, person,
   notes, timestamp.
5. **Settings** (small): change server/key, notification toggle, about (links to the
   two GitHub repos + demo video).

Design: FallWatch branding consistent with the dashboard, dark-mode aware, proper
loading/empty/error states (the error state matters — reviewers *will* open it on bad
wifi).

## 5. Milestones

Each milestone ends demoable. M0–M4 need **zero backend changes** and work in Expo Go
against the live demo server.

| # | Milestone | Contents | Acceptance | Est. |
|---|---|---|---|---|
| M0 | Scaffold + pairing | Expo 54 + TS + router + tabs; pairing screen; SecureStore; API client with typed responses | App in Expo Go connects to the live AWS demo and shows health OK | 0.5 d |
| M1 | Home dashboard | Status card, summary metrics, daily mini-chart, polling + pull-to-refresh | Fall reported via `report_fall()` turns the card red within 15 s | 0.5 d |
| M2 | Alerts + acknowledge | Alert list, optimistic acknowledge with API key, response times | Acknowledge from phone; dashboard's alert page reflects it | 0.5 d |
| M3 | Events + detail | Infinite scroll, filters, detail screen | Browse the full synthetic dataset smoothly | 0.5 d |
| M4 | Notifications v1 (local) | Foreground poll detects new unack alert → fires a local notification; tap → alert screen | Phone buzzes while app is open/backgrounded-recently, no backend change, works in Expo Go | 0.5 d |
| M5 | Remote push (real) | **Backend:** `POST /api/v1/push-tokens` + `ExpoPushNotifier` channel (POST to `exp.host/--/api/v2/push/send`) + pytest tests. **App:** token registration, deep link on tap | Kill the app, trigger a fall, phone gets a push within seconds | 1 d |
| M6 | Polish + portfolio | Dark mode, empty/error states, icon/splash, README + screenshots, platform README architecture update, re-cut demo video with the phone in frame, CI (tsc + eslint + jest) | Repo is public-ready; video shows camera → cloud → pocket | 1 d |

**Total: ~4.5 focused days.** Stretch (post-M6, optional): JWT caregiver login replacing
the shared key, TLS via Caddy + domain on the EC2 box (also upgrades the platform's
"Not Secure" demo caveat), EAS preview APK, offline cache persistence.

## 6. Backend changes (all in `fallwatch-platform`, M5 only)

1. `POST /api/v1/push-tokens` — body `{token: str, device_name: str | None}`; upsert
   into a new `push_tokens` table (Alembic migration). API-key-guarded (it's a write).
2. `ExpoPushNotifier` in `notifications.py` — `is_configured()` = any tokens in DB;
   `send()` posts to the Expo Push API (batched, 10-s timeout, failures logged not
   raised — same contract as the email channel). Fits the existing plug-in interface
   with no changes to `create_event`.
3. Tests for both; README API table + architecture diagram updated.

Estimated backend diff: ~150 lines + migration. It *demonstrates* the pluggable design
rather than just claiming it — good interview material.

## 7. Known constraints and decisions

- **Push demo hardware (decided 2026-07-11: iPhone-only, no paid developer accounts).**
  Apple's free tier has no push entitlement, so real remote push on the physical iPhone
  is out (paid Apple Developer tier only — not needed for this project). Free plan:
  - **M4 local notifications on the physical iPhone via Expo Go** — the demo-video
    moment (fall → phone buzzes in hand) at zero cost.
  - **M5 real remote push on an Android emulator on the Mac** (Google Play services
    image receives genuine Expo/FCM pushes with the app killed) — proves the real
    infrastructure end-to-end; README states the iOS-entitlement caveat honestly.
  - Bonus to test at M5: Expo Go on iOS has historically carried Expo's own push
    credentials — if push tokens still work there in the current SDK, real remote
    push lands on the iPhone for free. Plan does not depend on it.
- **Plain-HTTP server**: Android needs `usesCleartextTraffic: true` and iOS an ATS
  exception while the demo stays on HTTP. Documented in the README the same honest way
  the platform README handles it. TLS milestone removes this entirely.
- **Auth model**: the shared `X-API-Key` goes in SecureStore via the pairing screen —
  never committed, never hardcoded (the exact lesson learned from the 2021 uni app,
  worth one line in the README). JWT login is stretch, not MVP.
- **Repo layout**: the app lives in its own `fallwatch-mobile` repository; the small
  M5 backend additions land in `fallwatch-platform` as a normal feature change.

## 8. Portfolio deliverables checklist

- [ ] Public repo `fallwatch-mobile`: README (hero GIF/screenshot, architecture diagram
      showing all three repos, honest security notes), MIT licence, CI badge
- [ ] `fallwatch-platform` README: architecture diagram + API table updated, link to
      the mobile repo
- [ ] Demo video v2: fall → dashboard turns red → **phone buzzes → acknowledged from
      the lock screen** (aim ≤ 60 s, unedited like v1)
- [ ] CV: replace the 2021 uni-app line with one FallWatch Mobile bullet
      (React Native/TypeScript, real-time alerting, push notifications, EAS)
- [ ] GitHub profile README/pins: pin all three repos in pipeline order
