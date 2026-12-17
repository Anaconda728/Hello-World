# NEON TOKYO — Game Design Document

> Converted from `NEON_TOKYO_GDD_v0_1.docx`. This Markdown copy is now the source of truth; edit it here.
>
> **Technology change (17 Dec 2026):** the game is now built for the browser with TypeScript +
> Three.js instead of Unreal Engine 5 (see `Docs/PROJECT_NOTES.md`, "Engine"). Design sections
> are unchanged. Unreal-specific advice in §10 and §13 is kept for reference; where it names an
> Unreal feature, read it as the principle behind it (pinned versions, data-driven tuning, a
> documented export preset, profiling before adding effects).

Version 0.1  |  Concept & Pre-production  |  16 December 2026

An open-world cyberpunk crime RPG set in a reimagined Tokyo, 2070–2080.

Built with Unreal Engine 5 and Blender • PC-first • Solo-led production with AI assistance

## Document control

| Field | Current definition |
|---|---|
| Project title | NEON TOKYO (working title) |
| Document | Game Design Document (GDD), version 0.1 |
| Status | Foundational concept; decisions remain open where marked |
| Primary engine | ~~Unreal Engine 5~~ → browser: TypeScript + Three.js (Vite); versions pinned in `Game/package.json` |
| 3D production | Blender |
| Initial platform | Windows PC; console feasibility considered in architecture |
| Production model | Primarily solo developer, supported by AI tools and carefully scoped reusable systems |
| Core reference points | Open-world freedom and systemic city activity; immersive cyberpunk atmosphere and RPG progression |

## Contents

1. High concept and design pillars
2. Player fantasy and core loop
3. Setting and world structure
4. Story premise and narrative framework
5. Player character and progression
6. Gameplay systems
7. NPCs, factions, and city simulation
8. Missions and activities
9. Art and audio direction
10. Technical design and production pipeline
11. Scope, milestones, and risks
12. First playable vertical slice
13. Immediate project setup checklist
14. Open decisions and glossary

## 1. High concept and design pillars

### High concept

NEON TOKYO is a single-player, third-person-first open-world action RPG set in a fictionalized, near-future Tokyo between 2070 and 2080. The player is a former military operative who enters the city's criminal economy and becomes entangled in conflicts among street organizations, corporate powers, private security forces, and ordinary residents.

The game combines freeform urban exploration, driving, criminal opportunities, character customization, cybernetic progression, consequential relationships, and a reactive city. The aim is not to reproduce all of Tokyo at once, but to create a dense, believable selection of districts that can grow over time.

### Design pillars

| Pillar | Player-facing promise | Production implication |
|---|---|---|
| A city worth inhabiting | The player can wander, shop, travel, socialize, work, and discover stories outside missions. | Prioritize believable streets, interiors, routines, signage, transit, and ambient activity. |
| Freedom with consequences | Actions change relationships, access, danger, and opportunities. | Use systemic reputation, witnesses, heat, and faction state rather than only scripted outcomes. |
| Grounded cyberpunk | Advanced technology exists alongside familiar human needs and imperfect infrastructure. | Balance futuristic silhouettes with recognizable Japanese urban details. |
| Criminal ascent | The player builds influence through choices, contacts, risks, and earned resources. | Design repeatable jobs and faction progression that do not require endless bespoke missions. |
| Readable, tactile play | Movement, driving, combat, interaction, and menus feel responsive and legible. | Prototype controls and camera early; avoid building content on unstable foundations. |

### Target experience

- Single-player experience first. Multiplayer is explicitly out of scope for the initial production plan.
- Third-person camera as the default; first-person options may be evaluated after the core loop works.
- A mature, atmospheric tone with room for quiet everyday moments, tension, dark humor, and human relationships.
- A fictionalized Tokyo inspired by real geography and culture, not a one-to-one reconstruction.
- PC-first performance and controls, with scalable settings and input abstraction to preserve future console options.

## 2. Player fantasy and core loop

The player fantasy is to rebuild a life after military service in a city where nearly every institution has a price. The protagonist begins with useful skills but limited money, contacts, legal status, and local knowledge. Over time, they decide whether to become a feared fixer, a discreet operator, a corporate asset, a community protector, or something less easily categorized.

### Primary gameplay loop

1. Explore the city and identify people, places, rumors, services, and opportunities.
1. Choose an activity: story mission, faction job, side activity, personal errand, or freeform exploration.
1. Prepare through equipment, cyberware, vehicle choice, intel, contacts, and route planning.
1. Execute using a mix of conversation, stealth, traversal, driving, combat, hacking, and improvisation.
1. Resolve consequences: payment, injuries, heat, reputation changes, faction responses, and new leads.
1. Spend rewards on survival, upgrades, housing, vehicles, information, and access to new opportunities.

### Session rhythm

A short play session should still feel productive: a player can complete a delivery, discover a hidden interior, meet a contact, tune a vehicle, or resolve a small neighborhood problem. Longer sessions can connect these activities to multi-stage jobs and faction arcs.

## 3. Setting and world structure

### Time and social conditions

The setting spans 2070–2080. This date range is a creative frame, not a claim that the game predicts Japan's future. The city should feel technologically advanced but socially recognizable. Automation, surveillance, synthetic media, private infrastructure, neural interfaces, and black-market augmentation are widespread, but access is uneven.

### World layout

Use a large, continuous-feeling world assembled from production-friendly district modules. The map should be geographically inspired by Tokyo while compressing distances and combining real-world references into fictional neighborhoods. Rail lines, elevated roads, canals, rivers, bridges, and distinctive skyline silhouettes help the player build a mental map.

| District concept | Identity and gameplay role | Visual language |
|---|---|---|
| Shinjuku / Neon Core | Nightlife, hotels, entertainment, dense pedestrian streets, early criminal contacts. | Vertical signage, layered facades, crowds, wet pavement, bright commercial light. |
| Shibuya / Culture Grid | Retail, fashion, youth culture, public spaces, media, social missions. | Large crossings, screens, transit entrances, contemporary retail mixed with future tech. |
| Akihabara / Electric Quarter | Repair shops, cyberware brokers, electronics, hackers, specialist vendors. | Dense storefronts, cables, component stalls, animated displays, compact alleys. |
| Roppongi / Corporate Heights | Luxury, executive networks, private security, high-risk infiltration and social access. | Polished stone, controlled lighting, clean plazas, security checkpoints, premium interiors. |
| Kabukicho-inspired Night Ward | Clubs, host bars, illicit finance, street crews, rumor networks. | Narrow lanes, stacked venues, door staff, signage, service corridors. |
| Bay / Industrial Waterfront | Freight, warehouses, shipyards, logistics, smuggling, vehicle testing. | Container yards, cranes, flood barriers, sodium lighting, wind and water ambience. |
| Residential Belt | Apartments, local shops, schools, clinics, neighborhood stories and daily routines. | Mixed low- and mid-rise buildings, utility clutter, balconies, small parks and local signage. |

### Interior strategy

- Prioritize interiors that support gameplay: player housing, convenience stores, garages, clinics, bars, clubs, offices, safehouses, and mission locations.
- Use a mix of fully bespoke hero interiors, modular room kits, and controlled transition spaces.
- Avoid promising that every building is enterable. Make the boundary between accessible and inaccessible spaces feel intentional.
- Where possible, make interiors support multiple uses: a club can be a social hub, mission location, rumor source, and faction venue.

### World simulation priorities

- Time-of-day schedules and district-specific activity patterns.
- Weather states, especially rain, wet surfaces, fog, and occasional clear nights.
- Pedestrian density scaled by district, time, and performance budget.
- Traffic flow with believable intersections and a limited but varied vehicle roster.
- Ambient events: arguments, street performances, minor accidents, deliveries, police activity, and local commerce.
- Transit as world texture and potentially a fast-travel or travel system; detailed rail simulation is not required for the first slice.

## 4. Story premise and narrative framework

### Premise

The protagonist is a former military operative whose service has ended under unresolved circumstances. They arrive in Tokyo with a small reserve of money, a damaged professional reputation, and a handful of contacts who may or may not still be trustworthy. A seemingly ordinary security or recovery job pulls them into a dispute over stolen data, missing people, and a technology supply chain connecting street-level brokers to powerful corporate interests.

The story should begin personal and local, then widen. The player first needs a place to sleep and a way to earn money. Later, they discover that the city's criminal networks are not separate from the corporate order; they are often its shadow infrastructure.

### Protagonist design

- Background: former military operative; exact nationality, service branch, unit history, and reason for leaving remain open.
- Strengths: discipline, situational awareness, fieldcraft, stress tolerance, and familiarity with advanced equipment.
- Weaknesses: limited civilian network, difficulty trusting institutions, unresolved past, and potential physical or psychological consequences of service.
- Player agency: allow the player to shape temperament through dialogue and decisions without requiring a fully voiced custom protagonist at the outset.
- Avoid making military history a universal solution. Social, technical, and local knowledge should often outperform force.

### Narrative structure

| Act | Function | Example direction |
|---|---|---|
| Act I — Ground Level | Establish survival, neighborhood, contacts, and first criminal choices. | A small job goes wrong and reveals a larger market for stolen identity and neural data. |
| Act II — Networks | Introduce competing factions and consequences; let the player specialize. | The protagonist becomes valuable to multiple groups who want the same information for different reasons. |
| Act III — Ownership | Expose the corporate and political structure behind the conflict. | The player must choose who controls the evidence, who gets protected, and what the city learns. |

### Narrative rules

- Do not make every faction purely good or evil. Each should have interests, internal disagreements, and people who can be reasoned with.
- Consequences should be legible. The player should understand why a contact refuses service or why a district becomes more dangerous.
- Branching should be selective and reusable. Prefer meaningful changes to access, allies, mission methods, and endings over an unmanageable number of unique story branches.
- Use environmental storytelling: notices, public screens, apartment details, radio, overheard conversations, and changes to familiar locations.

## 5. Player character and progression

### Core attributes

| Attribute | Purpose | Example effects |
|---|---|---|
| Combat | Weapon handling, recoil control, defensive options. | More stable aim, faster weapon handling, specialized takedowns. |
| Mobility | Movement, traversal, vehicle handling. | Climbing efficiency, vaulting, stamina, driving control. |
| Technical | Hacking, electronics, devices, access systems. | Device intrusion, camera loops, vehicle diagnostics, technical dialogue. |
| Social | Negotiation, deception, intimidation, networking. | Better contract terms, alternate dialogue, reduced friction with contacts. |
| Survival | Recovery, awareness, resilience, field preparation. | Improved healing efficiency, threat detection, environmental resistance. |

Keep the first implementation modest: a small number of attributes and perks with clear effects. Avoid a huge skill tree until the player loop is proven.

### Cybernetic progression

- Optics: low-light vision, threat tagging, zoom, or evidence analysis.
- Neural interface: device access, tactical overlays, memory or data interactions.
- Reflex support: short-duration movement or handling benefits, balanced by cooldowns or resource costs.
- Limbs and skeletal support: carrying capacity, traversal, stability, or specialized interactions.
- Audio and sensory systems: directional awareness, signal detection, and environmental clues.
- Cyberware should have trade-offs such as cost, maintenance, heat, compatibility, or social consequences.

### Economy

- Use a single primary currency initially; add reputation and access as separate non-cash progression tracks.
- Income sources: legitimate work, contracts, racing, salvage, information brokerage, and faction jobs.
- Major expenses: housing, vehicle purchase and repair, equipment, cyberware, medical services, and bribes.
- Prices should communicate district wealth and risk. Do not create a complex economy before the basic reward loop is fun.

## 6. Gameplay systems

### Movement and interaction

- Responsive third-person locomotion: walk, jog, sprint, crouch, jump/vault, and context-sensitive traversal.
- Interaction system based on a consistent prompt and interface contract; support doors, vendors, objects, vehicles, and NPCs.
- Contextual animation and interaction points should be authored as reusable systems rather than one-off scripts.
- Begin with keyboard/mouse and controller support in mind, even if PC is the only initial target.

### Driving and vehicles

- Initial vehicle classes: compact car, sedan, performance coupe, motorcycle, van, and commercial vehicle.
- Vehicle loop: acquire, enter/exit, drive, damage, repair, customize, store, and retrieve.
- Start with one polished vehicle and a small test track before building a full traffic ecosystem.
- Use a clear vehicle data model for handling parameters, audio, damage, customization slots, and ownership.
- Do not attempt a complete real-world traffic simulation in the first milestone.

### Combat, stealth, and nonviolent alternatives

- Combat should be dangerous and readable, not the default answer to every problem.
- Stealth options: visibility, noise, cover, distraction, access credentials, and security-system manipulation.
- Nonviolent options: negotiation, bribery, deception, alternate routes, evidence trading, or calling in favors.
- First playable prototype: one basic weapon, one enemy archetype, simple cover/line-of-sight logic, and a clear fail/retry loop.
- Keep violence stylized and fictional; the design focus is player choice and encounter readability.

### Police, heat, and surveillance

- Separate immediate alert from persistent investigation. A witness report or camera record can create delayed consequences.
- Heat should be contextual: district, severity, evidence, witnesses, and faction influence can matter.
- Response tiers should be understandable and scalable, from local security attention to coordinated pursuit.
- For the first slice, implement a simple alert state and search behavior rather than a city-wide law-enforcement simulation.

### Hacking and technology

- Treat hacking as a focused interaction system, not a universal remote-control power.
- Early use cases: cameras, locked doors, terminals, evidence retrieval, and distraction devices.
- Use consistent access rules: required capability, range, risk, feedback, and outcome.
- Cyberware should expand options without invalidating physical exploration or social play.

## 7. NPCs, factions, and city simulation

### NPC behavior tiers

| Tier | Role | Implementation target |
|---|---|---|
| Ambient crowd | Makes streets feel populated. | Low-cost movement, avoidance, simple reactions, pooled spawning. |
| Routine NPC | Provides local texture and repeat encounters. | Simple schedule, home/work anchors, a few dialogue states. |
| Interactive NPC | Vendors, contacts, quest givers, named characters. | Persistent identity, dialogue, inventory/service, relationship state. |
| Combat/security NPC | Creates danger and mission challenge. | Perception, alert states, cover or patrol behavior, combat tuning. |

### Faction framework

| Faction archetype | Public face | Private interest | Gameplay relationship |
|---|---|---|---|
| Street syndicate | Nightlife, protection, local business ties. | Control territory, debt, and illicit logistics. | Jobs, intimidation, access, rivalry. |
| Tech broker network | Repairs, imports, specialist services. | Move restricted hardware and information. | Upgrades, hacking tools, rare components. |
| Corporate security group | Safety, asset protection, compliance. | Protect corporate secrets and influence. | Contracts, surveillance, access, pursuit. |
| Corporate power bloc | Infrastructure, employment, innovation. | Control data, markets, and political leverage. | High-level missions, resources, moral compromises. |
| Neighborhood coalition | Mutual aid, local commerce, community defense. | Preserve autonomy and protect residents. | Trust, safehouses, local intelligence. |

These are archetypes, not final proper names. Names, iconography, leadership, territory, and internal politics should be developed in a later world bible.

### Reputation model

- Track reputation separately for each major faction and selected neighborhoods.
- Reputation changes should unlock or close specific services, jobs, dialogue, and safe access.
- Avoid a single global morality score. Different groups should interpret the same action differently.
- Use clear feedback after major decisions and subtle environmental feedback for smaller changes.

## 8. Missions and activities

### Mission design template

| Field | Definition |
|---|---|
| Hook | Who offers the opportunity and why now? |
| Objective | What outcome is required, and what counts as success? |
| Approaches | At least two viable approaches where feasible: social, stealth, technical, or direct. |
| Complication | What changes the situation or tests the player's assumptions? |
| Consequences | What changes in money, heat, reputation, access, or relationships? |
| Replayability | Can the location, NPCs, or system support future emergent activity? |

### Activity categories

- Main story missions and faction chains.
- Short contracts: courier work, recovery, surveillance, escort, negotiation, and retrieval.
- Street activities: races, repair challenges, local competitions, and neighborhood favors.
- Exploration rewards: hidden rooms, data caches, unusual vendors, environmental stories, and collectibles with narrative purpose.
- Personal activities: apartment customization, vehicle maintenance, shopping, training, and social visits.

## 9. Art and audio direction

### Visual target

A deliberate blend of grounded urban realism and heightened cyberpunk spectacle. Materials, proportions, street clutter, architecture, and human behavior should feel believable; lighting, signage, interfaces, vehicles, and select technologies can be more expressive.

### Visual rules

- Contrast districts: corporate spaces are controlled, clean, quiet, and expensive; street spaces are layered, repaired, improvised, and noisy.
- Use Japanese visual references carefully: storefront scale, utility poles, vending machines, rail infrastructure, road markings, apartment balconies, signage density, and compact interiors.
- Create fictional brands and signage. Avoid relying on unlicensed logos or recognizable commercial branding.
- Favor coherent material response and lighting over excessive neon. Not every surface should glow.
- Rain is an atmospheric signature, not a permanent filter. Include dry nights, overcast days, dawn, and seasonal variation.

### Audio direction

- District-specific sound beds: traffic, rail, ventilation, crowds, signage, distant announcements, and weather.
- Layered music identity: electronic, industrial, ambient, contemporary Japanese influences, and licensed/original tracks as budget allows.
- Use spatial audio cues to make alleys, interiors, transit spaces, and rooftops feel distinct.
- Build a small original audio palette early; do not postpone sound until the end.

## 10. Technical design and production pipeline

### Engine architecture principles

- Use Unreal Engine 5 with a version selected and pinned for the project; do not casually upgrade mid-production.
- Use Blueprints for rapid iteration and content scripting; introduce C++ for foundational systems, performance-sensitive logic, and reusable framework code when justified.
- Use Enhanced Input for keyboard/mouse and controller mapping.
- Use World Partition and Data Layers when the map scale and streaming needs justify them; prototype a small district before committing to a large world architecture.
- Use Nanite and Lumen selectively after profiling target hardware. They are tools, not substitutes for optimization.
- Use Gameplay Tags or similarly structured identifiers for interaction types, factions, mission states, and item categories.
- Keep data-driven tuning in Data Assets or Data Tables rather than scattering values through graphs.

### Suggested Unreal project modules

| System | Initial responsibility |
|---|---|
| Player Framework | Character, camera, input, movement, interaction interface. |
| Interaction | Reusable interaction prompts and actor interface. |
| Vehicle Framework | Vehicle possession, enter/exit, tuning data, damage placeholder. |
| Mission Framework | Objectives, mission state, completion and failure events. |
| NPC Framework | NPC types, dialogue entry points, perception and basic state. |
| World Framework | Time, weather, district metadata, spawn and streaming rules. |
| Progression | Attributes, perks, currency, cyberware inventory. |
| Save System | Player state, world state, mission state, settings; introduced after prototypes stabilize. |

### Blender-to-Unreal asset pipeline

1. Model in Blender using consistent real-world scale and clean object naming.
1. Apply transforms where appropriate; verify normals, smoothing, pivots, and collision intent.
1. Create UVs and material slots with a controlled naming convention.
1. Export FBX for static meshes and skeletal meshes where suitable; use a documented export preset.
1. Import into Unreal and verify scale, orientation, materials, collision, and LOD/Nanite behavior.
1. Create reusable material instances and prefabs/Blueprint actors for modular assets.
1. Keep source .blend files in version control or a backed-up source-art directory; never rely only on imported engine assets.

### Naming conventions

| Asset type | Prefix example | Example |
|---|---|---|
| Static mesh | SM_ | SM_Tokyo_AlleyWall_01 |
| Skeletal mesh | SK_ | SK_Player_Base |
| Material | M_ | M_Asphalt_Wet |
| Material instance | MI_ | MI_Asphalt_Wet_Dark |
| Texture | T_ | T_Signage_Albedo_01 |
| Blueprint actor | BP_ | BP_Interactable_Door |
| Widget | WBP_ | WBP_InteractionPrompt |
| Animation | A_ | A_Player_Idle |
| Sound | S_ | S_Ambience_Alley_Night |

### Recommended source control

- Use Git with Git LFS for large binary assets, or a suitable Perforce workflow if the project grows and collaboration needs increase.
- Commit project configuration and source assets in logical increments.
- Keep large generated caches and disposable build output out of source control.
- Maintain at least one separate backup of the project and original Blender files.
- Use a simple changelog for engine version changes, plugins, and major asset pipeline changes.

## 11. Scope, milestones, and risks

### Production strategy

The project is solo-led. The primary risk is scope, not a lack of ideas. The production plan must prove one complete gameplay loop before expanding the map, mission count, or systemic complexity.

| Milestone | Deliverable | Exit criteria |
|---|---|---|
| M0 — Project setup | UE project, Blender pipeline test, source control, folder conventions. | A test mesh imports at correct scale; project opens from a clean checkout/backup. |
| M1 — Movement prototype | Third-person character, camera, input, interaction prompt. | Movement and one interaction feel reliable in a graybox street. |
| M2 — Neighborhood slice | One compact block with modular facades, street props, lighting, weather. | Player can navigate the block at a stable target frame rate on development hardware. |
| M3 — First NPC loop | One vendor/contact, basic dialogue, simple NPC reactions. | Player can approach, interact, receive a lead, and see a state change. |
| M4 — Vehicle loop | One vehicle, enter/exit, driving, parking and retrieval. | A short route can be driven repeatedly without major physics or camera defects. |
| M5 — First contract | A small mission with two approaches and a consequence. | Mission can start, progress, complete/fail, reward, and save state. |
| M6 — Vertical slice | Apartment → street → contact → job → vehicle → return. | A 10–20 minute coherent experience demonstrates the game's identity. |

### Major risks and mitigations

| Risk | Why it matters | Mitigation |
|---|---|---|
| Map too large too early | Content density and quality collapse; performance becomes difficult. | Start with one block, then one neighborhood. Expand only after repeatable production is proven. |
| Feature sprawl | Too many unfinished systems compete for time. | Keep a prioritized backlog and define a playable milestone before adding features. |
| Asset production bottleneck | A solo developer cannot handcraft every building and prop. | Use modular kits, trim sheets, decals, procedural placement, and a small set of hero assets. |
| NPC simulation cost | Crowds and complex AI can overwhelm performance and development time. | Use behavior tiers, pooling, distance-based simplification, and controlled crowd density. |
| Visual ambition vs hardware | High-end lighting and geometry can make the game inaccessible. | Profile early, define minimum/recommended PC targets later, and provide scalability settings. |
| Story branching complexity | Many unique branches multiply writing and implementation work. | Focus on reusable consequences: access, allies, hostility, mission methods, and selected endings. |

## 12. First playable vertical slice

The first vertical slice is a compact, polished experience—not a miniature version of the entire game. It should prove the atmosphere, movement, interaction, one NPC relationship, one short job, and one vehicle loop.

### Proposed 10–20 minute experience

1. Start in a small apartment at night. The player can inspect a few objects and use a terminal or phone.
1. Leave the building and reach a street-level convenience store or local vendor.
1. Meet a contact who offers a low-risk recovery or delivery contract.
1. Choose a simple approach: talk your way in, use a side entrance, or take a direct route.
1. Recover a package or data item and encounter a complication that reveals the job is not what it seemed.
1. Return to the contact or choose to keep, trade, or disclose the information.
1. Receive a reward and a new lead; the neighborhood's state or one relationship changes.

### What is deliberately excluded from the first slice

- A full Tokyo map, fully enterable skyscrapers, or a complete public transit simulation.
- Large-scale faction warfare, complex police simulation, or dozens of simultaneous mission chains.
- A huge weapon roster, extensive cyberware tree, multiplayer, or full character creator.
- Hundreds of unique NPC schedules or fully simulated city-wide economy.
- Console certification and optimization; architecture should remain mindful of future ports, but PC is the first target.

## 13. Immediate project setup checklist

### Unreal Engine

1. Install the current stable Unreal Engine 5 release supported by the intended plugins and hardware. Record the exact version in the project README.
1. Create a Games project using the Third Person template. Use a C++ project if comfortable with compiling C++; otherwise begin Blueprint-only and add C++ when needed.
1. Set project name to NeonTokyo and use a clear project directory that is backed up.
1. Enable Enhanced Input and verify keyboard/mouse plus controller mappings.
1. Create a small test map named L_Test_Blockout. Do not start with the full open-world map.
1. Set up source control before substantial asset creation.
1. Create folders: Content/NeonTokyo/Core, Characters, Environment, Vehicles, NPCs, UI, Audio, Materials, Data, Maps, and Tests.
1. Create a simple graybox street with a sidewalk, building shells, one doorway, one interaction object, and a lighting pass.
1. Profile the graybox on the actual development PC before adding expensive effects.

### Blender

1. Install a stable Blender release and create a project source-art directory separate from the Unreal project.
1. Set units to Metric and model with consistent real-world dimensions.
1. Create a test modular wall section, doorway, curb, and street prop.
1. Name objects consistently and apply transforms before export where appropriate.
1. Export one static mesh to FBX and import it into Unreal; verify scale, axis orientation, normals, UVs, and materials.
1. Save an export preset and write down the successful settings. Reuse them rather than improvising every export.

### First asset pack

- One modular wall section, one corner section, one doorway, one window module.
- One sidewalk/curb module and one road segment.
- Three street props: vending machine, utility box, and sign frame.
- One simple interior room kit: floor, wall, ceiling, door, and basic furniture.
- One wet asphalt material and one concrete material.
- One simple sign texture using fictional branding.

## 14. Open decisions and glossary

### Decisions to resolve next

- Protagonist: name, nationality, military background, reason for leaving service, and whether appearance is fixed or customizable.
- Tone: how grounded versus stylized the world should be, and how dark the main narrative becomes.
- Combat: desired balance among stealth, direct action, dialogue, and nonviolent problem-solving.
- World scale: approximate playable footprint and which district should host the first vertical slice.
- Technology rules: what is common consumer tech, restricted corporate tech, and black-market cyberware.
- Technical baseline: development PC specifications, target frame rate, minimum/recommended hardware, and selected Unreal version.
- Production tools: source control choice, task tracker, backup strategy, and any paid asset/plugin budget.

### Glossary

| Term | Meaning |
|---|---|
| GDD | Game Design Document: the evolving specification of the game's experience and systems. |
| Vertical slice | A small, representative section polished enough to demonstrate the intended final quality and connected systems. |
| Graybox | A rough level built from simple shapes to test scale, navigation, pacing, and gameplay before detailed art. |
| Modular kit | A set of compatible reusable pieces that can be combined into many buildings or environments. |
| World Partition | Unreal Engine's large-world streaming and organization system. |
| Nanite | Unreal Engine virtualized geometry system for supported high-detail meshes. |
| Lumen | Unreal Engine dynamic global illumination and reflections system. |
| Data Asset | An Unreal asset used to store reusable configuration data separately from gameplay logic. |

### Closing production principle

NEON TOKYO succeeds by being dense, coherent, and reactive—not merely large. Every new feature should strengthen the fantasy of inhabiting this city and making consequential choices within it. The project should expand only when the current milestone is playable, testable, and stable.
