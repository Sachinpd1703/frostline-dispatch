**Frostline Dispatch** README

---

## **Frostline Dispatch: Winter Relief Dispatch**

**Genre:** 3D Real-Time Logistics & Co-op Dispatch Game

**Platform:** Web Browser (Next.js + TypeScript + React Three Fiber / Three.js)

**Backend & Hosting:** AWS Amplify, AWS Lambda, API Gateway, Amazon DynamoDB

**Theme Fit:** Winter relief coordination reimagined as a fast, high-stakes, playable 3D winter town.

---

### 1. The Core Concept & 3D World

A sudden cold wave strikes a snow-covered town at night. Temperatures are dropping, night shelters are filling up, and donated winter gear is piling up at collection hubs.

The game takes place inside a **low-poly, dark-mode 3D winter world**—featuring a dusk-to-night skybox, exponential distance fog, glowing amber streetlights, falling snow particles, snow-capped buildings, warm lit shelter windows, and animated delivery vans/runners driving through connected city streets. Instead of cluttering the screen with dense menus or spreadsheets, **every key metric lives directly in the 3D world** (physical supply crates stack up outside collection hubs, and pulsing red/amber beacons rise above shelters running low on warmth).

* **Match Duration:** 3-minute shifts (fast, replayable, and ideal for a live hackathon demo).
* **Win/Score Condition:** Maximize **"Warmth Saved"** by delivering the right winter gear to the right shelter before its warmth meter drops to zero—with zero wasted trips.

---

### 2. The 3 Playable Roles

When players join a room (solo or multiplayer via a shareable room code), they pick one of **three distinct roles**. Each role switches the 3D camera seamlessly into a tailored perspective while reading and writing to the **same live AWS DynamoDB state**:

| Role | 3D Camera View | Core Responsibility | Gameplay Actions |
| --- | --- | --- | --- |
| **Supply Team** *(Hub Manager)* | **Angled 3D dock camera** framed on the Collection Point warehouse | Sort raw donation piles into dispatch-ready bundles before the queue overflows. | Click to **sort & pack** raw items into specific bundles (`Blankets`, `Adult Jackets`, `Kids' Coats`), tag them, and push them onto the live **Ready Board**. |
| **Volunteer** *(Runner / Driver)* | **Third-person chase camera** trailing your 3D delivery van/runner on the streets | Claim available bundles, drive through snowy roads, and deliver to matching shelters. | Claim a ready bundle, **drive (`WASD`/Arrows) or click road nodes** to navigate, respond to **Mid-Route Redirects**, and hit **Deliver**. |
| **Dispatcher** *(Coordinator)* | **Elevated aerial orbit camera** overlooking the entire 3D town | Balance demand across the city, flag urgent spikes, and resolve route conflicts. | Pan/zoom/orbit the town to spot flashing **Urgent Shelters**, drop priority pins, broadcast reroute alerts, and rebalance hubs during a **Cold Wave Surge**. |

*(Note: In **Solo Mode**, a single player can switch between all three roles and cameras on the fly using `1 / 2 / 3` so judges can experience the full loop alone.)*

---

### 3. Core Gameplay Features

#### A. Visual Inventory & Physical Bundles

Every item category has a distinct color and 3D shape so players can read the world at a glance:

* **Thermal Blankets** (Warm Amber crates)
* **Adult Jackets** (Teal bundles)
* **Kids' Coats** (Coral packs)

When a shelter needs 4 blankets, **4 floating amber slots** appear above its roof and physically fill up as deliveries arrive.

#### B. Live Atomic Claiming (Concurrency Built Into Gameplay)

Two Volunteers can spot the same high-priority bundle and race to claim it.

* Clicking **Claim** calls an **AWS Lambda** function running an **Amazon DynamoDB Conditional Write**.
* **First click wins:** The bundle snaps physically into their van and glows green.
* **Second click fails cleanly:** No duplicated stock or empty trips—the second player gets an instant visual bounce and toast: *"Already claimed by Volunteer 2! Nearest available bundle highlighted."*

#### C. Mid-Route Changes & Cold Wave Events

Every 45 seconds, the world shifts dynamically:

* **Sudden Walk-In Donation:** A shelter you are already driving toward flips **Green (Full)**. A floating warning beacon pauses your route: *"Shelter B is full! Reroute to Shelter D (+15s) or return to hub?"*
* **Cold Wave Alert:** Snowfall intensifies, the skybox and fog darken, and a shelter flips to **Critical (Red Beacon)** with a ticking warmth countdown. Delivering during a Cold Wave awards a **2× Bonus Multiplier**.

#### D. Shift Summary & Global Leaderboard

When the 3-minute timer expires, the camera pulls up into a smooth cinematic orbit around the glowing winter town while displaying:

* **People Warmed** (total correct deliveries)
* **Conflicts Avoided** (atomic race-condition blocks & smart reroutes)
* **Accuracy Rate & Live Rank** fetched from DynamoDB

---

### 4. Technical & AWS Architecture (Why Judges Will Care)

| Feature | How It Works Technically |
| --- | --- |
| **Multiplayer Room Sync** | Players join a shared `roomId`. State updates sync via API Gateway + Lambda + DynamoDB using short polling (every 1–1.5s) for reliable weekend execution, with WebSockets as a stretch goal. |
| **Zero Double-Booking** | **DynamoDB Conditional Expressions** (`#status = :ready`) prevent two volunteers from ever claiming the same bundle—even when clicked milliseconds apart in separate tabs. |
| **Atomic Rerouting** | **DynamoDB `TransactWriteItems`** handles mid-route shelter swaps so releasing one reservation and locking another happens as a single all-or-nothing transaction. |
| **Smooth Browser 3D** | Low-poly flat-shaded meshes (`flatShading: true`), instanced props (trees/streetlamps), `FogExp2` distance culling, and React-decoupled `useFrame`/animation loops keep framerates smooth on laptops. |
| **Zero-Stress Hosting** | **AWS Amplify** builds and deploys the Next.js + React Three Fiber frontend directly from GitHub. |

---

### 5. MVP Scope vs. "Nice to Have"

**Must-Have (Build First):**

1. Compact, explorable **3D winter town** (1 Collection Hub, 3 Shelters, connected road network, skybox/distance fog, falling snow).
2. Role & camera switcher (`1` Supply, `2` Volunteer, `3` Dispatcher).
3. Full loop: `Pack Bundle` → `Claim (Lambda + DynamoDB Conditional Write)` → `Drive / Route` → `Deliver`.
4. One **mid-route redirect event** and one **race-condition toast** demoable across two browser tabs.

**Nice-to-Have (If Finished Early):**

* Ambient winter wind, engine hum, and chime audio toggle (Web Audio API).
* One-click multiplayer room invite link.
* Dynamic lighting shift from midnight dark-blue to soft sunrise when the 3-minute shift ends.