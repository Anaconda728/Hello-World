#pragma once

#include "CoreMinimal.h"
#include "GameFramework/CheatManager.h"
#include "NTCheatManager.generated.h"

/**
 * Console commands for testing systems before their UI exists
 * (open the console with ` in PIE). Development builds only.
 *
 *   NTDump                               print campaign + mission state
 *   NTMoney 5000                         add (or remove) yen
 *   NTRep Faction.StreetSyndicate 20     change reputation
 *   NTFlag Flag.Slice.MetContact         set a world flag
 *   NTClearFlag Flag.Slice.MetContact    clear it
 *   NTHeat 2                             add heat
 *   NTStartMission <MissionAssetName>    start a mission from /Game/NeonTokyo/Data/Missions
 *   NTObjective <MissionTag> <ObjectiveTag>
 *   NTApproach <MissionTag> <ApproachTag>
 *   NTResolve <MissionTag> <OutcomeTag>
 *   NTFail <MissionTag>
 */
UCLASS()
class NEONTOKYO_API UNTCheatManager : public UCheatManager
{
	GENERATED_BODY()

public:
	UFUNCTION(Exec) void NTDump();
	UFUNCTION(Exec) void NTMoney(int32 Delta);
	UFUNCTION(Exec) void NTRep(const FString& FactionTag, int32 Delta);
	UFUNCTION(Exec) void NTFlag(const FString& FlagTag);
	UFUNCTION(Exec) void NTClearFlag(const FString& FlagTag);
	UFUNCTION(Exec) void NTHeat(int32 Delta);
	UFUNCTION(Exec) void NTStartMission(const FString& AssetName);
	UFUNCTION(Exec) void NTObjective(const FString& MissionTag, const FString& ObjectiveTag);
	UFUNCTION(Exec) void NTApproach(const FString& MissionTag, const FString& ApproachTag);
	UFUNCTION(Exec) void NTResolve(const FString& MissionTag, const FString& OutcomeTag);
	UFUNCTION(Exec) void NTFail(const FString& MissionTag);

private:
	class UNTCampaignSubsystem* Campaign() const;
	class UNTMissionSubsystem* Missions() const;
	void Print(const FString& Text) const;
	void SetFlagFromConsole(const FString& FlagTag, bool bSet);
};
