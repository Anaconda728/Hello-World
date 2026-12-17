#pragma once

#include "CoreMinimal.h"
#include "Campaign/NTConsequences.h"
#include "Engine/DataAsset.h"
#include "GameplayTagContainer.h"
#include "NTMissionDefinition.generated.h"

USTRUCT(BlueprintType)
struct NEONTOKYO_API FNTObjective
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission", meta = (Categories = "Objective"))
	FGameplayTag Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission")
	FText Description;

	/** Optional objectives never block resolving the mission. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission")
	bool bOptional = false;
};

USTRUCT(BlueprintType)
struct NEONTOKYO_API FNTApproach
{
	GENERATED_BODY()

	/** Approach.Social / Approach.Stealth / Approach.Technical / Approach.Direct */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission", meta = (Categories = "Approach"))
	FGameplayTag Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission")
	FText Description;

	/** Applied when the player commits to this approach (e.g. a bribe costs money up front). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission")
	FNTConsequences OnChosen;
};

USTRUCT(BlueprintType)
struct NEONTOKYO_API FNTMissionOutcome
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission", meta = (Categories = "Outcome"))
	FGameplayTag Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission")
	FText Description;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Mission")
	FNTConsequences Consequences;
};

/**
 * One mission, authored as a Data Asset in Content/NeonTokyo/Data/Missions.
 * Fields mirror the GDD §8 mission design template so the design doc and the
 * asset are the same thing. Level Blueprints / actors drive progress through
 * UNTMissionSubsystem using the tags defined here.
 */
UCLASS(BlueprintType)
class NEONTOKYO_API UNTMissionDefinition : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	virtual FPrimaryAssetId GetPrimaryAssetId() const override;

	const FNTMissionOutcome* FindOutcome(const FGameplayTag& OutcomeId) const;
	const FNTApproach* FindApproach(const FGameplayTag& ApproachId) const;
	bool HasObjective(const FGameplayTag& ObjectiveId) const;

#if WITH_EDITOR
	virtual EDataValidationResult IsDataValid(class FDataValidationContext& Context) const override;
#endif

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission", meta = (Categories = "Mission"))
	FGameplayTag MissionId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission")
	FText Title;

	/** Who offers the opportunity and why now? */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template", meta = (MultiLine = true))
	FText Hook;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template", meta = (Categories = "Faction"))
	FGameplayTag GiverFaction;

	/** What outcome is required, and what counts as success? */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template")
	TArray<FNTObjective> Objectives;

	/** At least two viable approaches where feasible. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template")
	TArray<FNTApproach> Approaches;

	/** What changes the situation or tests the player's assumptions? (design note) */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template", meta = (MultiLine = true))
	FText Complication;

	/** Ways the mission can end successfully, each with its own consequences. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template")
	TArray<FNTMissionOutcome> Outcomes;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template")
	FNTConsequences FailureConsequences;

	/** World flags required before the mission can be offered. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission", meta = (Categories = "Flag"))
	FGameplayTagContainer RequiredFlags;

	/** Can the location, NPCs or systems support future emergent activity? (design note) */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mission|Template", meta = (MultiLine = true))
	FText Replayability;
};
