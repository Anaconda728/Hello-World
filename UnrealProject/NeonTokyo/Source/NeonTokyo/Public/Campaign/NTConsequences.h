#pragma once

#include "CoreMinimal.h"
#include "GameplayTagContainer.h"
#include "NTConsequences.generated.h"

/**
 * What a decision changes (GDD §8 "Consequences": money, heat, reputation,
 * access, relationships). Missions, dialogue choices and world events all
 * describe their effects with this one struct so the results stay legible.
 */
USTRUCT(BlueprintType)
struct NEONTOKYO_API FNTConsequences
{
	GENERATED_BODY()

	/** Yen gained (positive) or lost (negative). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consequences")
	int32 Money = 0;

	/** Faction.* tag -> reputation delta. Each faction reads the same act differently. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consequences", meta = (Categories = "Faction"))
	TMap<FGameplayTag, int32> Reputation;

	/** World facts that become true: new leads, unlocked access, changed locations. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consequences", meta = (Categories = "Flag"))
	FGameplayTagContainer FlagsToAdd;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consequences", meta = (Categories = "Flag"))
	FGameplayTagContainer FlagsToRemove;

	/** Change to heat (persistent investigation pressure). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consequences")
	int32 Heat = 0;

	/** Player-facing summary shown after the decision ("Mori trusts you. The Kurogane crew does not."). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consequences", meta = (MultiLine = true))
	FText Summary;
};
