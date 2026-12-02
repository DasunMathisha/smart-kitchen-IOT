# Smart Commercial Kitchen Monitor — Implementation Plan

## Overview
A real-time IoT monitoring dashboard for commercial kitchens built with **Next.js (App Router)**, **Tailwind CSS**, **Lucide React**, **Recharts**, and **MongoDB (Mongoose)**. An **ESP32** node sends sensor telemetry via HTTP `POST` to `/api/sensors`, while the dashboard monitors thresholds, triggers visual/audio/browser alerts, logs incidents, and visualizes live trends.

---

## Sensor Data Contract & Alert Thresholds

**Endpoint:** `POST /api/sensors`

```json
{
  "gasValue": 450,
  "temperature": 28.5,
  "humidity": 52,
  "isWet": false,
  "dustbinPct": 40
}
```

| Field | Type | Range / Unit | Danger Condition | Severity / Description |
| :--- | :--- | :--- | :--- | :--- |
| `gasValue` | `number` | `0 – 4095` (ADC) | `> 2000` | Gas / smoke leak detected |
| `temperature` | `number` | `°C` | `> 38` | Excessive kitchen heat |
| `humidity` | `number` | `%` | Informational | Ambient relative humidity |
| `isWet` | `boolean` | `true` / `false` | `=== true` | Water leak / wet floor hazard |
| `dustbinPct` | `number` | `0 – 100` (`%`) | `>= 85` | Dustbin near or at capacity |

---

## Phase 1: Project Initialization & Dark Modern Dashboard UI (with Mock Data)
**Goal:** Establish the Next.js App Router project and build a responsive, dark-themed commercial kitchen control center powered by realistic mock data.

- **1.1 Project Setup**
  - Initialize Next.js (App Router, TypeScript or JavaScript — TypeScript recommended, Tailwind CSS, ESLint).
  - Install dependencies: `lucide-react`, `recharts`, `mongoose`.
  - Configure dark-mode aesthetic in `app/globals.css` and `app/layout.tsx` (slate/zinc dark surfaces, subtle borders, high-contrast status accents: emerald for Safe, amber for Warning, red/rose with subtle pulse for Danger).
- **1.2 Threshold & Type Definitions (`lib/thresholds.ts`)**
  - Define shared TypeScript interfaces (`SensorReading`, `AlertEvent`, `SensorStatus`) and centralized threshold evaluation helpers (`gasValue > 2000`, `temperature > 38`, `isWet === true`, `dustbinPct >= 85`).
- **1.3 Dashboard Layout & Components (Mock Data)**
  - **Top Header Bar:** App title ("Smart Commercial Kitchen Monitor"), overall kitchen safety status badge (`ALL SYSTEMS NORMAL` / `DANGER DETECTED`), live connection indicator, last-updated timestamp, and sound/notification controls (placeholders wired in Phase 3).
  - **KPI Sensor Cards Grid (`components/SensorCard.tsx`):**
    - Gas / Smoke Level (`0–4095`, threshold indicator & progress bar)
    - Kitchen Temperature (`°C`, danger badge when `> 38°C`)
    - Relative Humidity (`%`)
    - Floor Moisture / Water Leak (`DRY` vs `WET FLOOR` alert state)
    - Dustbin Fill Level (`0–100%`, progress bar & `>= 85%` danger state)
  - **Placeholder Sections:** Reserved layout slots for Alert History Log (Phase 3), Live Recharts Trend Graph (Phase 4), and Simulate Danger Test Panel (Phase 4).
- **Verification:** App builds cleanly and renders the responsive dark dashboard with mock sensor readings in both normal and danger states.

---

## Phase 2: MongoDB Connection, Mongoose Models & `/api/sensors` API Routes
**Goal:** Persist incoming ESP32 telemetry and alert events in MongoDB and expose validated REST endpoints.

- **2.1 Environment & Database Connection (`lib/mongodb.ts`)**
  - Configure `.env.local` (`MONGODB_URI`) and `.env.example`.
  - Implement a cached Mongoose connection singleton (`global.mongoose`) safe for Next.js App Router hot-reloading and serverless reuse.
- **2.2 Mongoose Schemas (`models/SensorReading.ts`, `models/AlertLog.ts`)**
  - `SensorReading`: `gasValue`, `temperature`, `humidity`, `isWet`, `dustbinPct`, `status` (`"normal" | "danger"`), `triggeredAlerts` (`string[]`), `createdAt` (indexed for fast latest/history queries).
  - `AlertLog`: `metric` (`"gas" | "temperature" | "water" | "dustbin"`), `message`, `value`, `threshold`, `acknowledged` (`boolean`), `createdAt`.
- **2.3 API Route Handlers (`app/api/sensors/route.ts`, `app/api/alerts/route.ts`)**
  - `POST /api/sensors`:
    - Parse and validate incoming ESP32 JSON payload (types and numeric ranges: `gasValue` 0–4095, `dustbinPct` 0–100, finite `temperature`/`humidity`, boolean `isWet`).
    - Evaluate danger thresholds and create `AlertLog` entries for any active danger conditions.
    - Save `SensorReading` to MongoDB and return `201 Created` with the saved document and alert flags.
  - `GET /api/sensors`:
    - Return the latest reading plus recent time-series readings (e.g., `?limit=30`) ordered chronologically for charts and KPI cards.
  - `GET /api/alerts` (and optional `PATCH` to acknowledge/clear):
    - Return recent `AlertLog` entries for the Alert History Log.
- **Verification:** Test `POST /api/sensors` and `GET /api/sensors` via `curl` / PowerShell `Invoke-RestMethod` and confirm records persist in MongoDB.

---

## Phase 3: Live 2-Second Polling, Browser Notifications, Alert Sound & Alert History Log
**Goal:** Connect the dashboard UI to live MongoDB telemetry and provide immediate multi-channel alerting when danger thresholds are breached.

- **3.1 Live 2-Second Polling (`hooks/useSensorPolling.ts` or dashboard client container)**
  - Poll `GET /api/sensors` and `GET /api/alerts` every `2000ms` (with overlap protection / `AbortController` and online/offline error state handling).
  - Update KPI cards, overall banner, and timestamps seamlessly without full page reloads.
- **3.2 Alert Sound Engine (`lib/alertSound.ts`)**
  - Implement a Web Audio API siren/beep synthesizer (zero external audio file dependencies) with a user-controlled Mute/Unmute toggle and browser autoplay-unlock handling on user interaction.
  - Trigger audible warning on transition into a danger state (or while unmuted danger persists with cooldown).
- **3.3 Browser Desktop Notifications (`Notification` API)**
  - Add an "Enable Notifications" control in the header to request `Notification.requestPermission()`.
  - Dispatch native browser notifications specifying the exact hazard (e.g., *"Gas Leak Alert: 2450 ADC"*, *"Wet Floor Detected"*) with deduplication/cooldown so notifications don't spam every 2 seconds.
- **3.4 Alert History Log (`components/AlertHistory.tsx`)**
  - Display timestamped alert records from MongoDB with severity badges, sensor metric icons, recorded values, and ability to acknowledge/filter alerts.
- **Verification:** Posting a danger payload to `/api/sensors` updates the dashboard within 2 seconds, triggers the alert sound (when unmuted), fires a browser notification (when permitted), and appends to the Alert History Log.

---

## Phase 4: Live Recharts Line Graph & "Simulate Danger" Test Panel
**Goal:** Add real-time trend visualization and an interactive testing panel so the system can be demonstrated and verified without physical ESP32 hardware.

- **4.1 Live Recharts Line Graph (`components/SensorChart.tsx`)**
  - Build a responsive dark-themed Recharts `LineChart` plotting recent readings over time (`gasValue`, `temperature`, `humidity`, `dustbinPct` — with toggleable series or dual-axis/normalized scaling so ADC 0–4095 and °C/% remain readable).
  - Include custom dark tooltip, threshold reference lines (`ReferenceLine` for temp `38°C`, dustbin `85%`, gas `2000`), and smooth updates from the 2-second polling stream.
- **4.2 "Simulate Danger" Test Panel (`components/SimulatePanel.tsx`)**
  - Add an interactive control drawer/card allowing one-click `POST /api/sensors` payloads:
    - **Preset Scenarios:** "Simulate Gas Leak" (`gasValue: 2850`), "Simulate High Temp" (`temperature: 44.5`), "Simulate Water Leak" (`isWet: true`), "Simulate Full Dustbin" (`dustbinPct: 95`), "Simulate Critical Multi-Fault", and "Reset to Normal".
    - **Custom Payload Sliders/Inputs:** Fine-grained testing of arbitrary sensor values.
  - Show immediate API response feedback (HTTP status & payload sent).
- **4.3 End-to-End Verification**
  - Verify live Recharts updates, threshold `ReferenceLine` indicators, and end-to-end flow from "Simulate Danger" -> `POST /api/sensors` -> MongoDB -> 2s polling -> UI danger banner + sound + notification + Alert History Log.
