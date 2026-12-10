# RESQFLOW AI

**Intelligent Coordination. Faster Relief. Safer Communities.**

> **Hackathon Prototype & Demonstration Notice:** ResQFlow AI is an early-stage emergency logistics coordination prototype using fictional demonstration data (centered on Chittoor, Tirupati, and nearby areas in Andhra Pradesh, India) persisted locally in browser `localStorage`. It is **not** a certified emergency dispatch system. Real-world dispatch, procurement, routing safety verification, and medical decisions require authorized human approval.

---

## Problem Statement

During floods, cyclones, and major infrastructure disruptions, emergency coordination teams struggle with fragmented information:
- Warehouse stock levels and supplier availability are tracked separately.
- Changing rainfall and wind hazards make staging hubs and roads unreliable.
- Vehicle capacities and simulated locations are disconnected from incoming relief requests.
- Prioritizing competing requests under time pressure lacks transparent decision support.

## Solution Overview

**ResQFlow AI** is a centralized, responsive mission-control web platform built with Next.js (App Router), TypeScript, Tailwind CSS, Leaflet/OpenStreetMap, Open-Meteo, and Google Gemini. It unites operational data, live weather telemetry, interactive hazard mapping, a **Smart Relief Priority Engine**, and five specialized AI/rule-based coordination agents behind a strict **human-in-the-loop** approval workflow.

---

## Main Features

- **Overview Dashboard**: Live KPIs derived directly from the application data store, Recharts analytics (Supply Distribution, Delivery Performance, Emergency Response Trends), priority preview, and recent AI agent logs.
- **Live Emergency Map**: Interactive Leaflet + OpenStreetMap view showing demonstration incidents, relief centres, warehouses, suppliers, simulated vehicle positions, and reported road hazards with layer filters, search, legend, and route safety notices.
- **Weather Intelligence**: Real-time Open-Meteo API integration displaying temperature, rainfall, wind speed, WMO condition interpretation, 12-hour forecast charts, transparent configurable risk rules, timestamps, and an explicit unavailable fallback state (never inventing live readings).
- **Supply Inventory**: Full CRUD inventory management across 6 relief categories (`Drinking water`, `Food packets`, `First-aid kits`, `Essential medicines`, `Blankets`, `Hygiene kits`) with search, category/availability filtering, form validation, and low-stock highlighting.
- **Supplier Management**: Add, edit, and remove fictional demo supplier records with lead times, supply capabilities, and availability status.
- **Vehicle & Delivery Management**: Register fleet units, assign vehicles to orders, update status, advance simulated positions (explicitly distinguished from live GPS), and inspect delivery history.
- **Relief Requests & Smart Relief Priority Engine**: Create and manage relief requests (`Pending`, `Approved`, `Assigned`, `In Transit`, `Delivered`, `Cancelled`) with a configurable 5-factor scoring engine (Reported Urgency, People Affected, Supply Availability, Hub Proximity, Access Constraints) and visual score breakdowns.
- **AI Command Center**: Five specialized modular agents (`Weather Intelligence`, `Inventory`, `Route Intelligence`, `Logistics`, `Relief Coordinator`) with live execution, input/output inspection, activity history, server-side Gemini integration, and deterministic rule-based fallbacks.
- **Relief Coordination Center**: Visual 10-step coordination workflow enforcing mandatory human operator approval at Step 8 and delivery confirmation at Step 10.
- **Analytics & Reports**: Date-filtered response history, category stock vs. threshold chart, fleet capacity utilization, completion rates, and downloadable CSV exports.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript |
| **Styling & Icons** | Tailwind CSS, Lucide React |
| **Charts** | Recharts |
| **Maps** | Leaflet, React Leaflet, OpenStreetMap tiles |
| **Weather API** | Open-Meteo Forecast API |
| **AI Integration** | Google Gemini API (`@google/genai` via server-side route) + Rule-Based Fallbacks |
| **Persistence** | Browser `localStorage` (local demo state only; does not sync across users) |
| **Testing** | Vitest |

---

## Architecture Diagram

```mermaid
flowchart TD
    UI["Next.js App Router UI Pages<br/>(Dashboard, Map, Weather, Inventory, Requests, Agents, Coordination, Analytics)"]
    Store["ResQFlowContext + Browser localStorage<br/>(Demo Seed Data & Operator Changes)"]
    Priority["Smart Relief Priority Engine<br/>(Configurable 5-Factor Scoring)"]

    UI <--> Store
    UI --> Priority
    Priority --> Store

    subgraph Agents["Multi-Agent Coordination Layer (src/lib/agents)"]
        InvAgent["1. Inventory Agent"]
        WeaAgent["2. Weather Intelligence Agent"]
        RouteAgent["3. Route Intelligence Agent"]
        LogAgent["4. Logistics Agent"]
        CoordAgent["5. Relief Coordinator Agent"]
        InvAgent --> CoordAgent
        WeaAgent --> CoordAgent
        RouteAgent --> CoordAgent
        LogAgent --> CoordAgent
    end

    UI --> Agents
    WeatherAPI["/api/weather -> Open-Meteo API"] --> WeaAgent
    GeminiAPI["/api/ai/analyze -> Google Gemini API<br/>(or Deterministic Fallback)"] <--> CoordAgent
    CoordAgent -->|"Mandatory Human Approval Gate"| UI
```

---

## AI Agent Descriptions

1. **Weather Intelligence Agent (`src/lib/agents/weatherAgent.ts`)**: Evaluates Open-Meteo current and short-term forecast readings against user-configurable rainfall and wind thresholds, flagging `High`, `Moderate`, `Low`, or `Unknown` risk when telemetry is unavailable.
2. **Inventory Agent (`src/lib/agents/inventoryAgent.ts`)**: Searches regional warehouses and suppliers for matching relief categories, identifies single-warehouse vs. split fulfillment, and calculates stock coverage ratios.
3. **Route Intelligence Agent (`src/lib/agents/routeAgent.ts`)**: Evaluates corridor geometry against reported road hazards (flooded causeways, blocked culverts, unverified reports) and appends mandatory field-verification disclaimers.
4. **Logistics Agent (`src/lib/agents/logisticsAgent.ts`)**: Ranks idle vehicles by available payload capacity, specialized vehicle type (e.g., Medical Cold-Chain Van, Water Tanker, 4x4 Utility Van), and simulated distance to pickup.
5. **Relief Coordinator Agent (`src/lib/agents/coordinatorAgent.ts`)**: Runs the four domain agents in logical sequence, detects missing telemetry or conflicting findings (e.g., stock ready but road blocked), optionally calls server-side Gemini for natural-language briefing synthesis, and requires human operator approval before dispatch.

---

## Project Folder Structure

```text
resqflow-ai/
├── .env.example
├── .eslintrc.json
├── .gitignore
├── LICENSE
├── next.config.ts
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── vitest.config.ts
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── ai/
    │   │   │   ├── analyze/route.ts
    │   │   │   └── status/route.ts
    │   │   └── weather/route.ts
    │   ├── agents/page.tsx
    │   ├── analytics/page.tsx
    │   ├── coordination/page.tsx
    │   ├── inventory/page.tsx
    │   ├── map/page.tsx
    │   ├── requests/page.tsx
    │   ├── suppliers/page.tsx
    │   ├── vehicles/page.tsx
    │   ├── weather/page.tsx
    │   ├── globals.css
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── layout/AppShell.tsx
    │   ├── map/EmergencyMapClient.tsx
    │   └── ui/
    │       ├── Badge.tsx
    │       ├── Card.tsx
    │       ├── EmptyState.tsx
    │       └── ToastContainer.tsx
    ├── context/ResQFlowContext.tsx
    ├── lib/
    │   ├── __tests__/
    │   │   ├── coordinatorAgent.test.ts
    │   │   ├── inventoryService.test.ts
    │   │   ├── logisticsAgent.test.ts
    │   │   ├── mapService.test.ts
    │   │   └── priorityEngine.test.ts
    │   ├── agents/
    │   │   ├── coordinatorAgent.ts
    │   │   ├── inventoryAgent.ts
    │   │   ├── logisticsAgent.ts
    │   │   ├── routeAgent.ts
    │   │   └── weatherAgent.ts
    │   ├── data/seedData.ts
    │   ├── services/
    │   │   ├── inventoryService.ts
    │   │   ├── mapService.ts
    │   │   ├── priorityEngine.ts
    │   │   └── weatherService.ts
    │   └── utils/
    │       ├── format.ts
    │       └── geo.ts
    └── types/index.ts
```

---

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables (optional for core demo):**
   ```bash
   cp .env.example .env.local
   ```
   Add your `GEMINI_API_KEY` in `.env.local` if you want Gemini natural-language synthesis enabled. Without a key, the platform runs cleanly using deterministic rule-based agent fallbacks.
3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional | Server-only Google Gemini API key. Never exposed to the browser. |
| `GEMINI_MODEL` | Optional | Gemini model ID (defaults to `gemini-2.5-flash`). |
| `NEXT_PUBLIC_APP_MODE` | Optional | App indicator (`demo`). |

---

## Testing & Verification Instructions

```bash
# Run Vitest unit tests
npm test

# Run TypeScript type check
npm run typecheck

# Run ESLint
npm run lint

# Run production build
npm run build
```

---

## Screenshots Placeholder

- `[Screenshot Placeholder: Overview Dashboard with KPI Cards & Recharts]`
- `[Screenshot Placeholder: Live Emergency Map (Andhra Pradesh Demo Corridor)]`
- `[Screenshot Placeholder: AI Command Center — 5 Specialized Agents]`
- `[Screenshot Placeholder: 10-Step Relief Coordination Center & Human Approval Gate]`

---

## Known Limitations

- **Local Persistence Only**: Edits, requests, and approvals are stored in browser `localStorage` and do not synchronize across multiple devices or operators.
- **Simulated Telemetry**: Vehicle positions are simulated coordinates rather than live hardware GPS feeds; incidents, warehouses, suppliers, and road hazards are demonstration records.
- **Straight-Line Corridor Approximation**: Route hazard evaluation measures proximity against straight-line corridors and reported hazard segments rather than turn-by-turn road network routing.
- **Network Dependency for External APIs**: Live weather requires outbound access to `api.open-meteo.com`, and Gemini synthesis requires a valid server-side `GEMINI_API_KEY`; when unreachable, fallback states are shown.

---

## Future Improvements

- Backend database (PostgreSQL / Supabase) with multi-user authentication and role-based access control.
- Turn-by-turn road network routing (OSRM / Valhalla) with verified municipal road-closure feeds.
- Real-time WebSocket / SSE dispatch updates and hardware GPS fleet telemetry integration.
- Automated SMS/email notifications for approved field teams after human sign-off.
