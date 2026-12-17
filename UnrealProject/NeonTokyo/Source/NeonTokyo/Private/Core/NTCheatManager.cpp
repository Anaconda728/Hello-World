#include "Core/NTCheatManager.h"

#include "Campaign/NTCampaignSubsystem.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "GameplayTagContainer.h"
#include "Missions/NTMissionDefinition.h"
#include "Missions/NTMissionSubsystem.h"
#include "NeonTokyo.h"

namespace
{
	FGameplayTag Tag(const FString& Name)
	{
		// ErrorIfNotFound=false: a typo should print a message, not assert.
		return FGameplayTag::RequestGameplayTag(FName(*Name), false);
	}
}

UNTCampaignSubsystem* UNTCheatManager::Campaign() const
{
	const UGameInstance* GI = GetWorld() ? GetWorld()->GetGameInstance() : nullptr;
	return GI ? GI->GetSubsystem<UNTCampaignSubsystem>() : nullptr;
}

UNTMissionSubsystem* UNTCheatManager::Missions() const
{
	const UGameInstance* GI = GetWorld() ? GetWorld()->GetGameInstance() : nullptr;
	return GI ? GI->GetSubsystem<UNTMissionSubsystem>() : nullptr;
}

void UNTCheatManager::Print(const FString& Text) const
{
	UE_LOG(LogNeonTokyo, Display, TEXT("%s"), *Text);
	if (GEngine)
	{
		GEngine->AddOnScreenDebugMessage(-1, 8.f, FColor::Cyan, Text);
	}
}

void UNTCheatManager::NTDump()
{
	if (Campaign() && Missions())
	{
		Print(Campaign()->DescribeState() + TEXT("\n") + Missions()->DescribeState());
	}
}

void UNTCheatManager::NTMoney(int32 Delta)
{
	if (UNTCampaignSubsystem* C = Campaign())
	{
		C->AddMoney(Delta);
		Print(FString::Printf(TEXT("Money: %d"), C->GetMoney()));
	}
}

void UNTCheatManager::NTRep(const FString& FactionTag, int32 Delta)
{
	const FGameplayTag Faction = Tag(FactionTag);
	if (!Faction.IsValid())
	{
		Print(TEXT("Unknown tag: ") + FactionTag);
		return;
	}
	if (UNTCampaignSubsystem* C = Campaign())
	{
		C->AddReputation(Faction, Delta);
		Print(FString::Printf(TEXT("%s = %d"), *FactionTag, C->GetReputation(Faction)));
	}
}

void UNTCheatManager::NTFlag(const FString& FlagTag)
{
	SetFlagFromConsole(FlagTag, true);
}

void UNTCheatManager::NTClearFlag(const FString& FlagTag)
{
	SetFlagFromConsole(FlagTag, false);
}

void UNTCheatManager::SetFlagFromConsole(const FString& FlagTag, bool bSet)
{
	const FGameplayTag Flag = Tag(FlagTag);
	if (!Flag.IsValid())
	{
		Print(TEXT("Unknown tag: ") + FlagTag);
		return;
	}
	if (UNTCampaignSubsystem* C = Campaign())
	{
		C->SetFlag(Flag, bSet);
		Print(FString::Printf(TEXT("%s %s"), *FlagTag, bSet ? TEXT("set") : TEXT("cleared")));
	}
}

void UNTCheatManager::NTHeat(int32 Delta)
{
	if (UNTCampaignSubsystem* C = Campaign())
	{
		C->AddHeat(Delta);
		Print(FString::Printf(TEXT("Heat: %d"), C->GetHeat()));
	}
}

void UNTCheatManager::NTStartMission(const FString& AssetName)
{
	const FString Path = FString::Printf(TEXT("/Game/NeonTokyo/Data/Missions/%s.%s"), *AssetName, *AssetName);
	UNTMissionDefinition* Mission = LoadObject<UNTMissionDefinition>(nullptr, *Path);
	if (!Mission)
	{
		Print(TEXT("No mission asset at ") + Path);
		return;
	}
	if (UNTMissionSubsystem* M = Missions())
	{
		Print(M->StartMission(Mission) ? TEXT("Started ") + Mission->MissionId.ToString() : TEXT("Could not start (see log)"));
	}
}

void UNTCheatManager::NTObjective(const FString& MissionTag, const FString& ObjectiveTag)
{
	if (UNTMissionSubsystem* M = Missions())
	{
		Print(M->CompleteObjective(Tag(MissionTag), Tag(ObjectiveTag)) ? TEXT("Objective complete") : TEXT("Refused (see log)"));
	}
}

void UNTCheatManager::NTApproach(const FString& MissionTag, const FString& ApproachTag)
{
	if (UNTMissionSubsystem* M = Missions())
	{
		Print(M->ChooseApproach(Tag(MissionTag), Tag(ApproachTag)) ? TEXT("Approach chosen") : TEXT("Refused (see log)"));
	}
}

void UNTCheatManager::NTResolve(const FString& MissionTag, const FString& OutcomeTag)
{
	if (UNTMissionSubsystem* M = Missions())
	{
		Print(M->ResolveMission(Tag(MissionTag), Tag(OutcomeTag)) ? TEXT("Mission resolved") : TEXT("Refused (see log)"));
		NTDump();
	}
}

void UNTCheatManager::NTFail(const FString& MissionTag)
{
	if (UNTMissionSubsystem* M = Missions())
	{
		Print(M->FailMission(Tag(MissionTag)) ? TEXT("Mission failed") : TEXT("Refused (see log)"));
	}
}
