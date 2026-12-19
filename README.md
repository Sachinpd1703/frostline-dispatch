# Frostline Dispatch — Winter Relief 3D Co-op

**Frostline Dispatch** is a 60 FPS 3D real-time winter relief logistics game built for **WeMakeDevs Winter Hacks** (Bharat Builds Tour with AWS).

A sudden cold wave strikes a snow-covered town at night. Players coordinate across three live roles—**Supply Team (`1`)**, **Volunteer Driver (`2`)**, and **Aerial Dispatcher (`3`)**—to pack winter donations, race to claim bundles without double-booking, and deliver them to shelters before warmth drops to zero.

---

## AWS Architecture

- **Frontend Hosting:** AWS Amplify Hosting (Vite + React + TypeScript + React Three Fiber + Zustand)
- **API Layer:** Amazon API Gateway (HTTP API v2) + AWS Lambda (Node.js 20)
- **Database & Concurrency:** Amazon DynamoDB (`FrostlineTable`, single-table design with 24h TTL)
  - **Atomic Bundle Claiming:** `UpdateCommand` with `ConditionExpression: "#status = :ready"` prevents two volunteers from claiming the same bundle simultaneously, returning `409 Conflict` + nearest available bundle.
  - **Atomic Mid-Route Rerouting:** `TransactWriteCommand` updates the bundle's target shelter and adjusts both shelters' reserved counts in a single all-or-nothing transaction.

Infrastructure template: [infra/template.yaml](infra/template.yaml)

---

## Local Development

### 1. Frontend (with instant 2-tab local atomic sync)
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:5173` in two browser tabs with the same room code to test live multi-tab claiming and race-condition handling immediately.

To connect the frontend to your live AWS HTTP API, create `web/.env`:
```env
VITE_API_URL=https://your-api-id.execute-api.region.amazonaws.com
VITE_USE_LOCAL_MOCK=false
```

### 2. Backend Build & Concurrency Verification
```bash
cd backend
npm install
npm run build
npm run test:concurrency
```

---

## AI Tool Disclosure
Built with assistance from **Antigravity** (AI coding assistant) for architecture planning, 60 FPS Three.js optimization patterns, and AWS Lambda/DynamoDB boilerplate.
