# Vertical slice — "Cold Storage"

> Status: **design proposal v0.1**. This expands GDD §12 into something buildable. Names, the
> district choice and all numbers are first-pass proposals; change them freely. The gameplay
> tags used here already exist in `UnrealProject/NeonTokyo/Config/DefaultGameplayTags.ini`.

## Pitch (one paragraph)

Night, a rented room above a shuttered noodle shop. The protagonist has ¥20,000 left and
rent due. The job board on their terminal points them to **Mori**, the night manager of the
convenience store on the corner, who also runs small "recoveries" for the local syndicate.
Mori wants a case pulled from a storage lockup down the block — "a debtor's collateral, low
risk." Inside the case is a drive of identity records. They belong to patients of an
unlicensed clinic two streets over, and those patients are about to be sold. The player
decides who ends up with the drive.

It proves every pillar in 10–20 minutes: a city worth inhabiting (apartment, konbini,
street), freedom with consequences (three approaches, three outcomes), grounded cyberpunk
(identity data as the commodity), criminal ascent (first contact, first money), readable
play (movement, interaction prompt, one guard).

## Location — proposal

GDD §14 leaves the slice district open. Proposal: **a backstreet block on the seam between
Shinjuku / Neon Core and the Residential Belt**, fictional name *Higashi-Kagerō*. It needs
only the first asset pack plus a few hero props, and it naturally contrasts neon frontage
with residential clutter.

```
           ┌────────────── road (SM_Tokyo_Road_Segment_01 ×6) ─────────────┐
 sidewalk  │ [APARTMENT]   [KONBINI]   vending   [LOCKUP FRONT]  shutter   │
           │  doorway       doorway    machine    attendant      (Direct)  │
           └──────┬───────────────────────────────────┬───────────────────┘
                  │ alley                             │ alley
                  └── side stair            side door (Stealth/Technical keypad)
```

One block, about 24 m × 40 m: three building shells (apartment, konbini, lockup), one
interior each (apartment room, konbini floor, lockup unit), one alley loop.

## Beat sheet

| # | Beat | Player does | Systems exercised | Flags / mission calls |
|---|---|---|---|---|
| 1 | Apartment | Wakes, inspects 2–3 objects (service photo, eviction notice), reads the job board on the terminal | Movement, interaction prompt, Inspect | `Flag.Slice.CheckedTerminal` |
| 2 | Street | Walks down to the corner; rain, signage, one vending machine (buy a drink, ¥150) | Vendor interaction, money | `TrySpend(150)` |
| 3 | Contact | Talks to Mori in the konbini; accepts the job | Contact interaction, mission start | `Flag.Slice.MetContact`, `StartMission(DA_Mission_ColdStorage)` |
| 4 | Approach | Reaches the lockup and picks a way in (see below) | Approaches, heat | `CompleteObjective(ReachLockup)`, `ChooseApproach(...)` |
| 5 | Recovery | Finds the case in unit 14; one guard on a patrol loop | Simple alert state, line of sight | `CompleteObjective(RecoverCase)` |
| 6 | Complication | Optionally plugs the drive into the unit's old terminal: patient intake records, with names and photos | Inspect, information | `CompleteObjective(ReadDrive)` (optional), `Flag.Slice.ReadDrive` |
| 7 | Decision | Takes the case to Mori, to the broker's courier at the vending machine (only after reading the drive), or to the clinic's back door | Outcome choice | `CompleteObjective(DecideCase)`, `ResolveMission(...)` |
| 8 | Aftermath | Back at the apartment: money, a message from whoever you helped, a new lead. The street reacts a little (Mori's shutter down, or the clinic light on) | Consequences UI, world-state change | `OnConsequencesApplied` |

## Mission definition — `DA_Mission_ColdStorage`

Create in `Content/NeonTokyo/Data/Missions/` as a Data Asset of class `NTMissionDefinition`.

| Field (GDD §8 template) | Value |
|---|---|
| MissionId | `Mission.Slice.ColdStorage` |
| Title | Cold Storage |
| GiverFaction | `Faction.StreetSyndicate` |
| Hook | Mori needs someone with no local history to clear a defaulted lockup before the debtor's friends do. Tonight, because the attendant changes shift at 02:00. |
| RequiredFlags | `Flag.Slice.MetContact` |
| Complication | The "collateral" is a drive of identity records stolen from an unlicensed clinic. Its patients are people with no papers. Mori either doesn't know or doesn't care. |
| Replayability | The lockup, the attendant and the clinic become repeatable job sites. Mori becomes a repeatable contract giver unless burned. |

**Objectives**

| Id | Description | Optional |
|---|---|---|
| `Objective.Slice.ReachLockup` | Get into the storage building | no |
| `Objective.Slice.RecoverCase` | Recover the case from unit 14 | no |
| `Objective.Slice.ReadDrive` | Find out what is on the drive | **yes** |
| `Objective.Slice.DecideCase` | Decide who gets the case | no |

**Approaches** (at least two must be viable; four are cheap here because they share one building)

| Id | How | OnChosen consequences |
|---|---|---|
| `Approach.Social` | Talk to the attendant: bluff ("Mori sent me") or bribe ¥3,000 | none. The bribe is a `TrySpend(3000)` in the attendant's dialogue; the bluff needs `Flag.Slice.CheckedTerminal` (the job board names the debtor) |
| `Approach.Stealth` | Alley side door. Code is on a sticky note inside the konbini's back office (`Flag.Slice.HasLockupCode`) | none |
| `Approach.Technical` | Spoof the side-door keypad (short hold-to-interact on `BP_Lockup_Keypad`) | Heat +1 (the keypad logs the spoof) |
| `Approach.Direct` | Force the front shutter | Heat +2, `Faction.CorpSecurity` −10 (their alarm contract) |

**Outcomes**

| Id | Trigger | Money | Reputation | Flags | Heat | Summary shown to player |
|---|---|---|---|---|---|---|
| `Outcome.Slice.Delivered` | Give the case to Mori | +30,000 | StreetSyndicate +15, Neighborhood −5 | +`Flag.Lead.SyndicateWork` | 0 | "Mori pays in cash and doesn't count it in front of you. There'll be more work." |
| `Outcome.Slice.Sold` | Sell the drive to the broker courier (needs `Flag.Slice.ReadDrive`) | +55,000 | StreetSyndicate −30, TechBrokers +15 | +`Flag.Slice.ContactBurned`, +`Flag.Lead.BrokerNetwork` | +1 | "Good money. Mori's shutter stays down when you walk past." |
| `Outcome.Slice.Returned` | Return the drive to the clinic (needs `Flag.Slice.ReadDrive`) | +5,000 | Neighborhood +25, StreetSyndicate −15 | +`Flag.Lead.ClinicDoctor` | 0 | "The doctor patches your hand and won't take payment. People on this street nod at you now." |

**FailureConsequences** (spotted by the guard and caught, or the case is lost): Heat +1,
StreetSyndicate −5. The mission can be retried; the player respawns at the apartment.

## Testing the logic before any UI exists

Run these in the PIE console (`` ` ``) against the cheat manager:

```
NTFlag Flag.Slice.MetContact
NTStartMission DA_Mission_ColdStorage
NTApproach Mission.Slice.ColdStorage Approach.Stealth
NTObjective Mission.Slice.ColdStorage Objective.Slice.ReachLockup
NTObjective Mission.Slice.ColdStorage Objective.Slice.RecoverCase
NTObjective Mission.Slice.ColdStorage Objective.Slice.DecideCase
NTResolve  Mission.Slice.ColdStorage Outcome.Slice.Returned
NTDump
```

Expected: money 25,000 (20,000 + 5,000), Neighborhood 25 (Friendly), StreetSyndicate −15
(Wary), `Flag.Lead.ClinicDoctor` set.

## Blueprints needed (all small)

| Blueprint | Parent | Notes |
|---|---|---|
| `BP_NTCharacter` | `NTCharacter` | Mannequin + anim BP from the Third Person pack; IA_* assigned |
| `BP_NTPlayerController` | `NTPlayerController` | IMC_Default assigned |
| `BP_NTGameMode` | `NTGameMode` | Pawn/controller set to the two above |
| `WBP_InteractionPrompt` | UserWidget | Binds `Interaction.OnFocusChanged` |
| `WBP_ConsequenceToast` | UserWidget | Binds `Campaign.OnConsequencesApplied`, shows `Summary` |
| `BP_Interactable_Door` | `NTInteractableActor` | `SM_Int_Door_01`, timeline rotates around the hinge pivot |
| `BP_Interactable_Inspect` | `NTInteractableActor` | Shows a text card; sets an optional flag |
| `BP_Interactable_Terminal` | `NTInteractableActor` | `SM_Int_Terminal_01`; job-board UI; sets `CheckedTerminal` |
| `BP_Interactable_VendingMachine` | `NTInteractableActor` | `TrySpend(150)` |
| `BP_Contact_Mori` | Character + `NTInteractable` | Three-line dialogue choice, starts and resolves the mission |
| `BP_Lockup_Keypad` | `NTInteractableActor` | `RequiredFlag = HasLockupCode`, or the hold-to-hack variant |
| `BP_Interactable_Case` | `NTInteractableActor` | `bSingleUse`; completes `RecoverCase` |
| `BP_Guard_Basic` | Character | M3: patrol spline, sight cone, alert → search → give up |

## Deliberately out of the slice

Per GDD §12: no combat beyond the guard catching you, no vehicle until M4 (then the broker
meet moves to the waterfront edge and you drive there), no full dialogue system (three-option
choice widgets only), no save system until M5.
