# VOYAGEAI — Your Entire Journey, One Conversation Away

VOYAGEAI is a multilingual, voice-first, MCP-powered travel planning, comparison, budgeting, and simulated booking platform designed for Indian travellers.

## Key Features

- **Multilingual Voice Assistant (`VOYAGE AI Assistant`)**: Supports English, Hindi, Tamil, Hinglish, and Tanglish with browser Web Speech API recognition/synthesis, live waveform visualizer, stop-speaking control, and accessible text fallback.
- **No Screens Experience**: Voice-driven 8-stage travel workflow (`Understand → Discover → Compare → Plan → Approve → Book → Verify → Manage`) plus live external MCP agent demonstration.
- **Interactive 3D Travel Globe & OpenStreetMap**: Three.js 3D globe with animated Indian route arcs and clickable hub beacons, paired with Leaflet maps on Explore and Itinerary views.
- **Smart Search & AI Comparison**: Search flights, trains, buses, local transport, hotels, and activities across 10 Indian cities (`Chennai`, `Bangalore`, `Hyderabad`, `Mumbai`, `Delhi`, `Goa`, `Ooty`, `Kodaikanal`, `Pondicherry`, `Kerala`) with reasoned recommendation badges.
- **Explicit Consent & Verified Bookings**: Simulated booking engine enforcing explicit consent records, idempotency keys, budget overspend checks, downloadable receipts, rescheduling, and refund calculation.
- **Real-Time Budget & Group Splitting**: Interactive Recharts analytics in `₹`, overspending alerts, AI cost-saving tips, and equal/custom group splits.
- **Live MCP Streamable HTTP Server (`/mcp`)**: Exposes 10 travel tools sharing the exact same SQLite-backed business logic as the React interface.

## Local Setup & Commands

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. The MCP Streamable HTTP endpoint is available at `http://localhost:3000/mcp`.

### Optional Gemini AI Key
VOYAGEAI works out of the box in zero-key Hackathon Demo Mode using its built-in multilingual rule-based fallback. To enable live Gemini NLU (`gemini-4-hydrogen`), set `GEMINI_API_KEY` in your environment.

### Tests & Production Build

```bash
npx tsx --test tests/voyageai.test.ts
npm run lint
npm run build
npm start
```
