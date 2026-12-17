#include "Campaign/NTCampaignSubsystem.h"

#include "NeonTokyo.h"

void UNTCampaignSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	Money = StartingMoney;
}

void UNTCampaignSubsystem::AddMoney(int32 Delta)
{
	if (Delta == 0)
	{
		return;
	}
	const int32 Old = Money;
	Money = FMath::Max(0, Money + Delta);
	OnMoneyChanged.Broadcast(Money, Money - Old);
}

bool UNTCampaignSubsystem::TrySpend(int32 Amount)
{
	if (Amount < 0 || Amount > Money)
	{
		return false;
	}
	AddMoney(-Amount);
	return true;
}

int32 UNTCampaignSubsystem::GetReputation(FGameplayTag Faction) const
{
	const int32* Value = Reputation.Find(Faction);
	return Value ? *Value : 0;
}

void UNTCampaignSubsystem::AddReputation(FGameplayTag Faction, int32 Delta)
{
	if (!Faction.IsValid() || Delta == 0)
	{
		return;
	}
	int32& Value = Reputation.FindOrAdd(Faction);
	const int32 Old = Value;
	Value = FMath::Clamp(Value + Delta, MinReputation, MaxReputation);
	if (Value != Old)
	{
		UE_LOG(LogNeonTokyo, Log, TEXT("Reputation %s: %d -> %d"), *Faction.ToString(), Old, Value);
		OnReputationChanged.Broadcast(Faction, Value, Value - Old);
	}
}

ENTStanding UNTCampaignSubsystem::StandingFromReputation(int32 Value)
{
	if (Value <= -50) return ENTStanding::Hostile;
	if (Value <= -15) return ENTStanding::Wary;
	if (Value < 15) return ENTStanding::Neutral;
	if (Value < 50) return ENTStanding::Friendly;
	return ENTStanding::Trusted;
}

ENTStanding UNTCampaignSubsystem::GetStanding(FGameplayTag Faction) const
{
	return StandingFromReputation(GetReputation(Faction));
}

bool UNTCampaignSubsystem::HasFlag(FGameplayTag Flag) const
{
	return Flag.IsValid() && Flags.HasTagExact(Flag);
}

bool UNTCampaignSubsystem::HasAllFlags(const FGameplayTagContainer& Required) const
{
	return Flags.HasAllExact(Required);
}

void UNTCampaignSubsystem::SetFlag(FGameplayTag Flag, bool bSet)
{
	if (!Flag.IsValid() || HasFlag(Flag) == bSet)
	{
		return;
	}
	if (bSet)
	{
		Flags.AddTag(Flag);
	}
	else
	{
		Flags.RemoveTag(Flag);
	}
	UE_LOG(LogNeonTokyo, Log, TEXT("Flag %s %s"), *Flag.ToString(), bSet ? TEXT("set") : TEXT("cleared"));
	OnFlagChanged.Broadcast(Flag, bSet);
}

void UNTCampaignSubsystem::AddHeat(int32 Delta)
{
	const int32 Old = Heat;
	Heat = FMath::Clamp(Heat + Delta, 0, MaxHeat);
	if (Heat != Old)
	{
		OnHeatChanged.Broadcast(Heat, Heat - Old);
	}
}

void UNTCampaignSubsystem::ApplyConsequences(const FNTConsequences& C)
{
	AddMoney(C.Money);
	for (const TPair<FGameplayTag, int32>& Pair : C.Reputation)
	{
		AddReputation(Pair.Key, Pair.Value);
	}
	for (const FGameplayTag& Flag : C.FlagsToRemove)
	{
		SetFlag(Flag, false);
	}
	for (const FGameplayTag& Flag : C.FlagsToAdd)
	{
		SetFlag(Flag, true);
	}
	AddHeat(C.Heat);
	OnConsequencesApplied.Broadcast(C);
}

FString UNTCampaignSubsystem::DescribeState() const
{
	FString Out = FString::Printf(TEXT("Money: %d\nHeat: %d/%d\nReputation:"), Money, Heat, MaxHeat);
	TArray<FGameplayTag> Factions;
	Reputation.GetKeys(Factions);
	Factions.Sort([](const FGameplayTag& A, const FGameplayTag& B) { return A.ToString() < B.ToString(); });
	for (const FGameplayTag& Faction : Factions)
	{
		Out += FString::Printf(TEXT("\n  %s = %d (%s)"), *Faction.ToString(), Reputation[Faction],
			*UEnum::GetDisplayValueAsText(GetStanding(Faction)).ToString());
	}
	Out += TEXT("\nFlags:");
	for (const FGameplayTag& Flag : Flags)
	{
		Out += TEXT("\n  ") + Flag.ToString();
	}
	return Out;
}
