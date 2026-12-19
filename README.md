# Neon Sprawl

A dark-neon cyberpunk city builder that runs in the browser. Raise towers, fusion cores and data spires from
above, then drop to street level and **walk** or **drive** through an endless rain-soaked megacity. The sprawl
keeps generating dense city in every direction as you move.

## Download and play (v1.5.0)

1. Download [`releases/NeonSprawl-v1.5.0.zip`](releases/NeonSprawl-v1.5.0.zip) (about 270 KB).
2. Unzip it anywhere and double-click **`Play Neon Sprawl.html`**.

That's it: it runs in your browser straight from the folder, with no install, launcher or internet
connection. Best in an up-to-date Chrome, Edge or Firefox. `README.txt` in the zip covers controls and
troubleshooting. If it stutters on a laptop, set **Settings → Graphics quality** to Low or Medium.

## Windows desktop app (v1.5.0)

A standalone Windows build wraps the same game in Electron: its own window, no browser needed.

1. Extract `NeonSprawl-v1.5.0-win64.zip` (right-click → Extract All).
2. Run **`Neon Sprawl.exe`**. The build isn't code-signed, so on first launch SmartScreen may say
   "Windows protected your PC": click **More info → Run anyway**.

It's portable (no installer, no admin rights). Saves live in `%APPDATA%\Neon Sprawl`. F11 or Alt+Enter
toggles fullscreen. On laptops with two GPUs it asks Windows for the faster one.

Build it yourself from any OS (needs Node 18+, `curl` and `zip`; downloads and checksum-verifies the
Electron runtime into `.cache/`):

```sh
npm install
npm run build:win    # -> dist/NeonSprawl-v<version>-win64/ and .zip
```

The zip is about 150 MB, which is over GitHub's 100 MB file limit, so it isn't committed to the repo.
Attach it to a GitHub Release instead.

## Develop

The source is plain ES modules with no build step needed for development (Three.js is vendored in `vendor/`):

```sh
python3 -m http.server 8000   # or: npm run dev
# open http://localhost:8000
```

To build the portable release (bundles everything into one script so it runs from `file://`):

```sh
npm install
npm run build        # -> dist/NeonSprawl-v<version>/ and dist/NeonSprawl-v<version>.zip
```

Bump `version` in `package.json` and `VERSION` in `src/config.js` together; the build checks they match.

## Landing page and saves

- **New World**: pick a name and a seed (same seed, same city), and optionally Sandbox for unlimited credits
  and every building unlocked.
  You start in a cleared district with one fusion core, surrounded by endless generated sprawl.
- **Continue / Load World**: every city is a save slot in this browser. Each slot can be loaded, exported to a
  `.json` file, or deleted.
- **Import Save File**: load an exported `.json`.
- In game, **Esc** (or ☰) opens the menu: Save, Save as new slot, Export save file, Save & quit to title.
  Cities also autosave every 20 seconds while something has changed.

## Controls

| Mode | Controls |
|------|----------|
| **Build** | LMB place / drag · RMB-drag orbit · WASD pan (Shift = fast) · Q/E rotate · wheel zoom · `1`–`9`, `0`, `-` build tools · `G` grow · `X` demolish · `J` goals panel |
| **Walk** (`F`) | WASD move · Shift run · Space jump, Space again in mid-air for a kinetic double jump · `Q` reflex dash · `E` talk · `M` clear marker · `X` optic overlay · mouse look · `V` summon car |
| **Drive** (`V`) | W/S throttle/brake · A/D steer · Space drift · Shift boost · `C` camera · `X` optic overlay · `F` step out |
| Anywhere | `B` builder · `Esc` menu · `H` hide HUD · `P` quick save |

## Combat and the law

| Weapon | Key | Notes |
|--------|-----|-------|
| Mono-Katana | `1` | Melee sweep, hits everything in front of you |
| SP-9 Smart Pistol | `2` | Smart-link bends shots toward the target nearest the crosshair |
| HX-7 Plasma Rifle | `3` | Hold to fire; bolts splash |
| Tachyon Railgun | `4` | Slow, devastating, pierces every target in the line |
| EMP Grenade | `5` | Area damage; wrecks and stuns drones; refills over time |

LMB fire · RMB aim · wheel cycles · `R` reload · press a weapon's key again to holster.
Your shield regenerates out of combat. If you flatline you wake up at the nearest Chrome Clinic, minus 10% of
your credits.

Gangs turn hostile if you attack or shoot near them, sometimes just for loitering on their turf, and crews
occasionally **ambush** you in the street. Hostile gang members are fair game.

**Wanted level**: unprovoked attacks on pedestrians, robots, calm gang members or enforcer drones (or running
people over) light up stars, double if a patrol sees it. Enforcer drones hunt and shoot you; heavy drones
join at 3+ stars. To shake them: break contact until the evade meter fills (three times faster hiding in a
dark alley), pay to wipe your record at a **Data Spire** or **Chrome Clinic** (walk up and press `E`), or
flatline.

## The city

The sprawl is divided into **named districts** of seven kinds: entertainment (magenta signs and billboards),
financial (tall cyan glass towers), industrial (amber-lit reactors and uplinks), old town (low brick
tenements), garden (green, full of parks), data quarter (violet server spires) and undercity (dim, red,
gang-ridden). Each district has a coloured **light beacon** with its name over its centre, visible from far
away. The HUD names the district you're in and shows an arrow and distance back **home**.


Dense downtowns alternate with **open districts** of parkland and empty lots, which are good places to build.
**Elevated highways** on two levels (14 m and 24 m) cross over each other on pylons. Where a highway dips to
street level is an on-ramp: drive or walk up it.

## Life on the streets

- **Robots**: bipedal humanoid robots walk the sidewalks: couriers, noodle-bar servers, decommissioned
  security bots, street preachers, data brokers. Walk up to one and press **E**:
  - *How was your day?* Each robot has a role, an owner corp and a mood, and tells its own story.
  - *Mark somewhere on my map*: the nearest Chrome Clinic, Data Spire, Uplink, a gang hangout, or your
    district. A light pillar, an on-screen compass and a minimap pin guide you there. `M` clears it.
  - *Got a question for me?* Robots ask about dreams, chrome, sunsets and identity, react to your answer,
    and sometimes tip you a data-chit.
- **Gangs**: five crews (Chrome Jackals, Null Saints, Rust Dogs, Ghost Wire, Red Lotus Syndicate) hold
  territories across the sprawl and hang out around burning barrels in dark graffiti alleys. Get close and
  the HUD warns you're on their turf. Talk to them (**E**) for lore or a **courier job**: carry a package to
  a drop point for credits. If an enforcer drone scans you on the way, you may be fined.
- **Drones of all sizes** fly over the city on their own, and you can deploy more with the **Drone** tool (`N`)
  in build mode:
  - *Air Taxi (solo / duo)*: one- or two-seat pods with visible pilots, cruising the avenues.
  - *Transport Ferry*: ship-sized passenger drones with two decks of lit windows full of commuters.
  - *Enforcer Scanner*: patrols the streets with a searchlight and a sweeping laser scanner, scanning anyone
    below. Gangs clear out within ~150 m of a deployed enforcer.

  Deployed drones operate around the spot you click, add a little income, and show as amber rings in build
  mode. Demolish over them to recall them.

On foot your **optic implant** scans whatever you look at: owner corp, height, occupants, network security.
**Optic overlay** (`X`) switches to an edge-detected cyber-vision with a scan pulse.

## Building

| Tool | What it does |
|------|--------------|
| Road | Drag an L-shaped road. Most buildings need road access to count. |
| Hab Stack / Corp Tower / Arcology | Homes, jobs, or both (Arcology is 2×2). |
| Fusion Core | Plasma reactor supplying power. Power shortages cut income and stop growth. |
| Data Spire | Server tower with glyph streams pouring down it. Jobs and bonus income. |
| Drone Hub | Landing pad with a circling delivery-drone swarm. |
| Chrome Clinic | Cybernetics clinic with augmentation vats, a giant robotic arm and a holographic cyber-head. |
| Uplink Array | Lattice tower that fires a laser up through the smog. Big bonus income. |
| Neon Plaza / Holo-Ad | Glowing park that boosts growth / towering billboard. |
| Drone | Deploy an air taxi, transport ferry or enforcer scanner (pick the type in the bar above the toolbar). |
| Grow | Adds height. Growing a sprawl building claims it as yours. |
| Demolish | Drag a box. Refunds 50% of your own buildings. |

Only buildings **you** own count toward population, jobs, power and income. The generated sprawl is
scenery until you claim it.

## City tiers and corp contracts

Your city grows from a Squat into a Megacity. The **goals panel** on the left in build mode (`J` to hide or
show it) shows your tier, what the next one needs and unlocks, and your corp contracts.

| Tier | Needs | Unlocks | Max tower level |
|------|-------|---------|-----------------|
| Squat | (start) | Road, Hab Stack, Corp Tower, Fusion Core, Neon Plaza, Holo-Ad, solo Air Taxi | 3 |
| Block | 400 residents | Chrome Clinic, Drone Hub, duo Air Taxi · ¢5,000 grant | 3 |
| District | 1,500 residents, ¢12/s, 2 contracts, 40% approval | Data Spire, Enforcer Scanner · ¢15,000 | 4 |
| Borough | 5,000 residents, ¢40/s, 5 contracts, 55% approval | Arcology, Uplink Array · ¢40,000 | 5 |
| Metroplex | 12,000 residents, ¢90/s, 9 contracts, 65% approval | Transport Ferry · ¢100,000 | 6 |
| Megacity | 30,000 residents, ¢200/s, 14 contracts, 70% approval | ¢250,000, +10% income | 6 |

Every tier also adds 4% to your income. Tiers are never lost once reached.

**Corp contracts**: three offers at a time, each from one of the city's corps with a credit reward. Goals
include housing residents, providing jobs, keeping spare power, an income target, running a number of one
building type, growing towers to your height limit, deploying drones, laying roads and running courier
jobs for the street gangs (on foot, talk to a gang and take a job), plus from v1.5.0 retaking a gang-held
district, raising approval, covering a citizen need and taking gang members down on foot. Finished contracts
pay at once and a new offer replaces them; ✕ swaps an offer for another for 10% of its reward.

**Sandbox** worlds have every tool, drone and height unlocked from the start. Cities saved by v1.3.0 or
earlier load at the tier their residents and income already earn.

## Living city

Your citizens have needs, and each district of your city (the named neighbourhoods with beacons) is judged
on its own: services only help the district they stand in. The **City life** section of the goals panel
shows how well each need is covered across your city, which one is shortest and what fixes it.

| Need | From | Covered by |
|------|------|------------|
| Power | Squat | Fusion Cores (the grid is shared city-wide) |
| Safety | Squat | Enforcer drones deployed in the district (1,500 residents each), Chrome Clinics, Neon Plazas, Arcologies, a little from Corp Towers |
| Nightlife | Squat | Holo-Ads, Neon Plazas, Arcologies |
| Health | Block | Chrome Clinics, Arcologies |
| Net access | District | Data Spires, Uplink Arrays, Drone Hubs, Arcologies |

Levelled-up services cover more residents, and every district gets a little for free. **Approval** (top bar)
is the average coverage, weighted by residents. It scales income from 85% to 115%, District and higher
tiers need a minimum approval, and districts under 45% stop auto-growing.

**Gangs**: from Block on, the five street crews move in on any district of 300+ residents whose safety
coverage is under 75%. Each district has its crew (the one whose turf it sits on). The **Turf** list shows
their grip and whether it's rising; at 50% you're warned, and at 100% (about six minutes of total neglect)
the crew holds the district: its safety counts as zero, its buildings stop growing, up to 40% of your
income goes to their protection racket, its beacon and minimap streets turn the crew's colour, and armed
crews hang out on your streets there and open fire when you come close. Ambushes are four times as likely
there on foot. Push them back by deploying Enforcer drones in the district, building safety services, or
taking crew members down on foot (each one loosens their grip; wiping out a whole crew more so). A
district is free again once their grip falls to 30%, and a Turf war contract pays extra for it.

Squats are left alone, and **Sandbox** worlds never lose districts. Cities from v1.4.0 or earlier load with
quiet streets and three minutes of calm before the crews start sizing them up.

## Code layout

```
index.html, css/style.css   landing page, HUD, menus, import map
src/main.js                 renderer, post FX (bloom, grade, glitch, optic overlay), title/loading/game states
src/city.js                 infinite chunked city: seeded street layout, streaming, editing, economy, save format
src/progression.js          city tiers, unlocks, height limits, corp contracts (pure logic, tested headless)
src/living.js               citizen needs, approval, gang influence and takeovers per district (pure logic, tested)
src/crews.js                the five street crews and whose turf each tile is
src/buildings.js            procedural generators for every structure + holograms
src/materials.js            canvas-generated windows, server LEDs, signs, ads, data streams; shared materials
src/world.js                smog sky, skyline that follows you, rain, searchlights
src/traffic.js              hover-cars, cyber-augmented pedestrians, sky traffic, blimps, steam
src/drones.js               air taxis, transport ferries, enforcer scanners (ambient + deployed)
src/humanoids.js            instanced articulated biped rig (robots, gang members)
src/npcs.js                 street robots and alley gangs
src/dialogue.js, conversation.js   procedural robot/gang dialogue and the talk flows
src/markers.js              map marker / courier drop point
src/textures.js             generated surface textures (facades, asphalt, paving...) and world-space mapping
src/districts.js, landmarks.js   named districts with themes; beacons marking their centres
tools/build.mjs             release build (esbuild bundle, offline fonts, zip)
tools/test/                 headless tests: node tools/test/run.mjs (needs `npm install`)
tools/build-win.mjs         Windows desktop build (Electron runtime + branded exe via resedit)
desktop/                    Electron shell (main.js), app icon
release/README.txt          player-facing readme shipped in the zip
releases/                   built release zips
src/saves.js                localStorage save slots, file export/import
src/modes/                  build (orbit camera + tools), walk (augmented first person), drive (hover-car)
```
