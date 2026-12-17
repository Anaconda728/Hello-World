# Roadmap

Milestones and exit criteria are from GDD §11. Rule: **don't start the next milestone until the
current one's exit check passes.**

## M0 — Project setup *(in progress)*
- [x] Repo layout, `.gitignore`, Git LFS `.gitattributes`
- [x] GDD in Markdown (`Docs/GDD.md`)
- [x] C++ project skeleton: `.uproject`, targets, module, config, gameplay tags
- [x] Blender pipeline: naming, UCX collision, world UVs, FBX preset (`Tools/Blender/nt_pipeline.py`)
- [x] First asset pack generated and round-trip verified at correct scale (17/17)
- [ ] Pick and record the UE version; build the C++ project on the dev PC
- [ ] Import one FBX into Unreal and verify scale, orientation, collision, materials
- [ ] `git lfs install`, push, then clone to a second folder and confirm the project opens
- **Exit:** a test mesh imports at correct scale; the project opens from a clean checkout.

## M1 — Movement prototype
- [x] (code) `ANTCharacter`: walk/jog/sprint/crouch/jump, over-the-shoulder boom
- [x] (code) Interaction contract `INTInteractable` + `UNTInteractionComponent` + `ANTInteractableActor`
- [x] (code) `ANTPlayerController` adds the mapping context; `UNTCheatManager` debug commands
- [ ] Editor work in `Docs/UNREAL_SETUP.md` §2–§5 (input assets, BPs, prompt widget, graybox map)
- [ ] Tune feel: speeds, rotation rate, camera lag, boom length (in BP, not C++)
- [ ] Gamepad pass
- **Exit:** movement and one interaction feel reliable in a graybox street.

## M2 — Neighbourhood slice
- [ ] Graybox the Higashi-Kagerō block (`Docs/VERTICAL_SLICE.md` layout)
- [ ] First real materials: `M_Asphalt_Wet`, `M_Concrete`, one fictional sign texture
- [ ] Night lighting, rain on/off, fog
- [ ] Profile on dev hardware; record target frame rate
- **Exit:** the block can be navigated at a stable target frame rate.

## M3 — First NPC loop
- [x] (code) Campaign state: money, per-faction reputation, flags, heat, consequences
- [ ] `BP_Contact_Mori` with a three-option choice widget
- [ ] `BP_Guard_Basic`: patrol, sight cone, alert → search → give up
- [ ] `WBP_ConsequenceToast` bound to `OnConsequencesApplied`
- **Exit:** approach, interact, receive a lead, see a state change.

## M4 — Vehicle loop
- [ ] One Chaos vehicle (compact car), enter/exit via `INTInteractable`
- [ ] Vehicle data asset (handling, audio, damage placeholder, ownership)
- [ ] Park and retrieve; a short test route
- **Exit:** a short route can be driven repeatedly without major physics or camera defects.

## M5 — First contract
- [x] (code) Data-driven missions: `UNTMissionDefinition` + `UNTMissionSubsystem`
- [ ] Author `DA_Mission_ColdStorage` from `Docs/VERTICAL_SLICE.md`
- [ ] Wire the four approaches and three outcomes in the level
- [ ] Save system: serialise `UNTCampaignSubsystem` + mission states (`USaveGame`)
- [ ] Automation tests for campaign/mission logic
- **Exit:** the mission can start, progress, complete/fail, reward, and save state.

## M6 — Vertical slice
- [ ] Apartment → street → contact → job → vehicle → return, 10–20 minutes
- [ ] Audio palette: rain, street bed, konbini interior, one music cue
- **Exit:** a coherent 10–20 minute experience that shows the game's identity.
