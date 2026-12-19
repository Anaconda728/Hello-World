# Changelog

## 1.5.0

- **Citizen needs**: residents need power, safety and nightlife from the start, health from Block and net
  access from District. Each district of your city is judged on the services built inside it: Enforcer
  drones, Chrome Clinics and Neon Plazas keep it safe; Holo-Ads, plazas and Arcologies are its nightlife;
  clinics keep it healthy; Data Spires, Uplink Arrays and Drone Hubs keep it online.
- **Approval** (new top-bar stat): the residents-weighted average of how well needs are covered. It scales
  income from 85% to 115%, District needs 40%, Borough 55%, Metroplex 65% and Megacity 70%, and districts
  under 45% stop auto-growing.
- **Gang takeovers**: from Block on, the street crew whose turf a district sits on moves in when its safety
  coverage drops under 75%. You're warned at 50% influence; at 100% they hold the district: safety counts as
  zero, growth stops, up to 40% of income goes to their protection racket, armed crews hang out on your
  streets there and shoot on sight, ambushes are four times as likely, and its beacon and minimap streets
  turn the crew's colour.
- **Pushing them back**: deploy Enforcer drones in the district, build safety services, or take crew
  members down on foot (each one loosens their grip, wiping out an occupying crew more so). The district is
  freed when their influence falls to 30%.
- **New contracts**: Turf war (retake a held district, pays extra), Public image (raise approval), Civic
  services (raise a need's coverage) and Street sweep (take down gang members on foot).
- **Goals panel**: new City life section with a bar per need, a hint naming the shortest need and what
  fixes it, and a Turf list of districts under pressure with each crew's grip and trend. The district panel
  shows when you're on gang-held streets. Reaching a tier announces any new need.
- **Sandbox** stays forgiving: no income penalty and gangs never take districts.
- **Saves**: v1.4.0 and older cities load straight in with quiet streets and three minutes of calm before
  the crews start sizing them up. Their tier is kept.
- Headless tests for needs, approval, takeovers, retaking, contracts and save migration
  (`tools/test/living.test.mjs`).

## 1.4.0

- **City tiers**: your city now grows through six tiers: Squat, Block, District, Borough, Metroplex and
  Megacity. Each tier needs more residents and income (and, from District up, completed corp contracts),
  pays a one-off credit grant, and adds 4% to your income for good (Megacity adds another 10%).
- **Unlocks**: new worlds start with roads, hab stacks, corp towers, fusion cores, plazas, holo-ads and solo
  air taxis. Chrome Clinics, Drone Hubs and duo taxis open at Block; Data Spires and enforcer drones at
  District; Arcologies and Uplink Arrays at Borough; transport ferries at Metroplex. Locked tools are
  greyed out with a padlock and say which tier opens them.
- **Height limits**: towers can grow to level 3 at first, then 4 at District, 5 at Borough and 6 at
  Metroplex. Auto-growth and claiming sprawl buildings respect the limit.
- **Corp contracts**: three offers at a time from the city's corps, each with a credit reward: house
  residents, provide jobs, keep spare power, hit an income target, run a number of a building type, grow
  towers to the height limit, deploy drones, lay roads, or run courier jobs for the street gangs on foot.
  Finished contracts pay out and a new offer takes their place. The ✕ button swaps an offer for another
  for 10% of its reward.
- **Goals panel** in build mode (left side) shows your tier, progress bars to the next one, what it
  unlocks and your contracts. `J` or the City tier stat in the top bar hides and shows it.
- **Sandbox** still unlocks every tool, drone and height; tiers and contracts are tracked for fun.
- **Saves**: cities from earlier versions load straight in and are placed at the tier their residents and
  income already earn, so nothing you built is lost. Save slots show each city's tier.
- Headless tests for tiers, contracts, save migration and the goals panel (`tools/test/`).

## 1.3.0

- **Building textures**: facades are now detailed surfaces instead of flat window grids: concrete, brick,
  stucco and metal-panel walls with framed windows, sills, mullions, blinds, curtains, people and screens
  inside lit rooms, air-conditioning units, drainpipes, rust streaks and weathering. Windows are recessed and
  glossy, walls matte, so reflections pick out the glass.
- **Road and ground textures**: asphalt with aggregate, cracks, tar seams, patches, oil stains and mirror
  puddles; paved sidewalks; bitumen roofs; plated metal; cracked bare ground; textured park lawns with glowing
  moss; chipped, tyre-worn lane paint. Surfaces are mapped from world position, so they tile seamlessly over
  every slab, ramp and pylon.
- Texture detail follows the graphics setting (Low: no surface relief; High: double-resolution facades and
  asphalt). Changing it applies on the next launch.
- **Districts**: the city is divided into named neighbourhoods of seven kinds (entertainment, financial,
  industrial, old town, garden, data quarter, undercity). Each has its own neon colours, wall materials,
  building mix, skyline height, kerb lights and lanterns.
- **Wayfinding**: a coloured light beacon with the district's name floats over each district centre and is
  visible through the fog; the HUD shows the district you are in, announces when you enter a new one, and
  points the way home with distance; minimap streets take their district's colour.

## 1.2.0

- **People**: pedestrians, robots and gang members share a new smooth-limbed, jointed body (capsule limbs,
  shaped torsos, rounded heads, hands and feet). Pedestrians are now full figures in coats with skin tones,
  optic visors and domed umbrellas they actually hold, instead of pegs.
- **Movement**: a real walk cycle (knees lift, hips sway, shoulders counter-rotate, elbows bend, the body
  bobs), running leans forward, idle figures breathe, shift their weight and look around, and pedestrians
  ease into a sprint when they panic.
- **Drones**: rounded hulls (teardrop air taxis with tail booms and skids, airship-like ferries with
  wrap-around window decks and a belly ad screen, saucer-bodied enforcers with a gimballed eye), ducted fans
  with visibly spinning blades.
- **Flight**: drones bank into turns, dip their noses with speed, slow into corners and power out, and
  hover with a slight drift; stunned drones wobble with stalled rotors.
- Fix: patrol drones no longer all appear right on top of you.

## 1.1.0

- **Combat**: five weapons: Mono-Katana (melee sweep), SP-9 Smart Pistol (auto-aim), HX-7 Plasma Rifle
  (automatic, splash), Tachyon Railgun (pierces everything in a line) and EMP Grenades (area damage,
  wreck and stun drones, auto-fabricated). LMB fire, RMB aim, 1-5 / wheel to switch, R reload.
- Health with a regenerating shield, damage flashes, hit markers. Flatline and you wake up at the nearest
  Chrome Clinic with a 10% medical bill.
- **Gangs fight back**: attack them, fire near them, or linger on their turf and the crew turns hostile,
  strafes and shoots. Random street **ambushes** while on foot. Downed members drop credits. A wiped-out
  crew's alley stays quiet for a few minutes.
- **Wanted level (0-5 stars)**: unprovoked attacks on pedestrians, robots, calm gang members or enforcer
  drones (and running people over) raise heat; seen by a patrol counts double. Pursuit drones hunt you,
  heavy drones from 3 stars. Lose them by breaking contact (3x faster hiding in a dark alley), paying at a
  Data Spire or Chrome Clinic to wipe your record, or flatlining. Pedestrians panic at gunfire; robots flee.
- **City layout**: dense districts now alternate with open districts of parkland and empty lots, and
  **elevated highways** on two levels (14 m and 24 m) cross over each other on pylons. Their on-ramps dip to
  street level, so you can drive and walk up onto the decks.

## 1.0.0 (first stable release)

- **Windows desktop app**: `Neon Sprawl.exe` (Electron 44) with its own window and icon, F11
  fullscreen, a native Save As dialog for exports, a crash-restart prompt and Quit to desktop.
  Saves go to `%APPDATA%\Neon Sprawl`.
- **Portable download**: unzip and double-click `Play Neon Sprawl.html`. Runs offline from disk in any
  modern browser, with fonts bundled.
- **Title screen**: Continue, New World (name, seed, sandbox), Load World (slots with export/delete),
  Import save file, Settings.
- **Settings**: graphics quality presets (Low / Medium / High), mouse sensitivity, FPS counter. The game
  suggests a lower preset if it detects sustained low frame rates.
- In-game naming/confirm dialogs replace browser `prompt()`/`confirm()`.
- **Stability**: a crash screen instead of a frozen black screen, recovery from one-off frame errors,
  and a clear message when WebGL is unavailable or the GPU driver resets.
- **Endless procedural city**, streamed in chunks around you; edited chunks are saved.
- **Build**: roads, Hab Stacks, Corp Towers, Arcologies, Fusion Cores (power grid), Data Spires,
  Drone Hubs, Chrome Clinics, Uplink Arrays, Neon Plazas, Holo-Ads, deployable drones, Grow and Demolish.
- **Walk**: first person with cyberware (dash, double jump, optic scan, optic overlay vision).
- **Drive**: arcade hover-car with drift, boost and three cameras.
- **Street life**: talkable bipedal robots (day stories, map markers, questions), alley gangs with
  territories and courier jobs, air taxis, transport ferries, enforcer scanner drones, traffic,
  pedestrians, blimps, rain and steam.
