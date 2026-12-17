#pragma once

#include "CoreMinimal.h"
#include "Campaign/NTConsequences.h"
#include "GameplayTagContainer.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "NTCampaignSubsystem.generated.h"

UENUM(BlueprintType)
enum class ENTStanding : uint8
{
	Hostile,
	Wary,
	Neutral,
	Friendly,
	Trusted
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTMoneyChanged, int32, NewTotal, int32, Delta);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_ThreeParams(FNTReputationChanged, FGameplayTag, Faction, int32, NewValue, int32, Delta);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTFlagChanged, FGameplayTag, Flag, bool, bNowSet);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTHeatChanged, int32, NewHeat, int32, Delta);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FNTConsequencesApplied, const FNTConsequences&, Consequences);

/**
 * The persistent, non-spatial state of a playthrough: money, per-faction
 * reputation, world flags and heat. Lives on the GameInstance so it survives
 * level travel; the Save System (M5) will serialise exactly this.
 *
 * Deliberately no global morality score (GDD §7 "Reputation model").
 */
UCLASS()
class NEONTOKYO_API UNTCampaignSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	// ---- Money (single primary currency, GDD §5 "Economy") --------------------
	UFUNCTION(BlueprintPure, Category = "Campaign|Money")
	int32 GetMoney() const { return Money; }

	UFUNCTION(BlueprintCallable, Category = "Campaign|Money")
	void AddMoney(int32 Delta);

	/** Spends if affordable. Returns false (and changes nothing) otherwise. */
	UFUNCTION(BlueprintCallable, Category = "Campaign|Money")
	bool TrySpend(int32 Amount);

	// ---- Reputation ------------------------------------------------------------
	UFUNCTION(BlueprintPure, Category = "Campaign|Reputation")
	int32 GetReputation(UPARAM(meta = (Categories = "Faction")) FGameplayTag Faction) const;

	UFUNCTION(BlueprintCallable, Category = "Campaign|Reputation")
	void AddReputation(UPARAM(meta = (Categories = "Faction")) FGameplayTag Faction, int32 Delta);

	UFUNCTION(BlueprintPure, Category = "Campaign|Reputation")
	ENTStanding GetStanding(UPARAM(meta = (Categories = "Faction")) FGameplayTag Faction) const;

	UFUNCTION(BlueprintPure, Category = "Campaign|Reputation")
	static ENTStanding StandingFromReputation(int32 Value);

	// ---- World flags -------------------------------------------------------------
	UFUNCTION(BlueprintPure, Category = "Campaign|Flags")
	bool HasFlag(UPARAM(meta = (Categories = "Flag")) FGameplayTag Flag) const;

	UFUNCTION(BlueprintPure, Category = "Campaign|Flags")
	bool HasAllFlags(const FGameplayTagContainer& Flags) const;

	UFUNCTION(BlueprintCallable, Category = "Campaign|Flags")
	void SetFlag(UPARAM(meta = (Categories = "Flag")) FGameplayTag Flag, bool bSet = true);

	UFUNCTION(BlueprintPure, Category = "Campaign|Flags")
	const FGameplayTagContainer& GetFlags() const { return Flags; }

	// ---- Heat (simple slice version; city-wide police sim is out of scope) --------
	UFUNCTION(BlueprintPure, Category = "Campaign|Heat")
	int32 GetHeat() const { return Heat; }

	UFUNCTION(BlueprintCallable, Category = "Campaign|Heat")
	void AddHeat(int32 Delta);

	// ---- Consequences --------------------------------------------------------------
	UFUNCTION(BlueprintCallable, Category = "Campaign")
	void ApplyConsequences(const FNTConsequences& Consequences);

	/** Multi-line human-readable dump for debugging (NT.DumpCampaign cheat). */
	UFUNCTION(BlueprintPure, Category = "Campaign|Debug")
	FString DescribeState() const;

	UPROPERTY(BlueprintAssignable, Category = "Campaign")
	FNTMoneyChanged OnMoneyChanged;

	UPROPERTY(BlueprintAssignable, Category = "Campaign")
	FNTReputationChanged OnReputationChanged;

	UPROPERTY(BlueprintAssignable, Category = "Campaign")
	FNTFlagChanged OnFlagChanged;

	UPROPERTY(BlueprintAssignable, Category = "Campaign")
	FNTHeatChanged OnHeatChanged;

	/** Fired after a whole consequence bundle lands: drive the post-decision feedback UI from this. */
	UPROPERTY(BlueprintAssignable, Category = "Campaign")
	FNTConsequencesApplied OnConsequencesApplied;

	static constexpr int32 MinReputation = -100;
	static constexpr int32 MaxReputation = 100;
	static constexpr int32 MaxHeat = 5;

	/** The protagonist arrives with "a small reserve of money" (GDD §4). */
	static constexpr int32 StartingMoney = 20000;

private:
	UPROPERTY()
	int32 Money = 0;

	UPROPERTY()
	TMap<FGameplayTag, int32> Reputation;

	UPROPERTY()
	FGameplayTagContainer Flags;

	UPROPERTY()
	int32 Heat = 0;
};
