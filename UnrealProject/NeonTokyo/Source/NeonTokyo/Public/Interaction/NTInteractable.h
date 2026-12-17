#pragma once

#include "CoreMinimal.h"
#include "GameplayTagContainer.h"
#include "UObject/Interface.h"
#include "NTInteractable.generated.h"

class APawn;

UINTERFACE(MinimalAPI, Blueprintable)
class UNTInteractable : public UInterface
{
	GENERATED_BODY()
};

/**
 * The single interaction contract (GDD §6 "Movement and interaction").
 * Doors, vendors, terminals, pickups, vehicles and NPCs all implement this,
 * so the player, the prompt widget and later the AI never special-case them.
 * Implement in C++ (override the _Implementation functions) or in any
 * Blueprint via Class Settings > Interfaces.
 */
class NEONTOKYO_API INTInteractable
{
	GENERATED_BODY()

public:
	/** Text for WBP_InteractionPrompt, e.g. "Open", "Talk to Mori", "Buy drink (¥150)". */
	UFUNCTION(BlueprintNativeEvent, BlueprintCallable, Category = "Interaction")
	FText GetInteractionPrompt(APawn* InstigatorPawn) const;

	/** False hides the prompt (locked, wrong time of day, faction refuses service...). */
	UFUNCTION(BlueprintNativeEvent, BlueprintCallable, Category = "Interaction")
	bool CanInteract(APawn* InstigatorPawn) const;

	UFUNCTION(BlueprintNativeEvent, BlueprintCallable, Category = "Interaction")
	void Interact(APawn* InstigatorPawn);

	/** Interaction.* tag: lets UI pick an icon and AI/missions filter by type. */
	UFUNCTION(BlueprintNativeEvent, BlueprintCallable, Category = "Interaction")
	FGameplayTag GetInteractionType() const;

	virtual FText GetInteractionPrompt_Implementation(APawn* InstigatorPawn) const { return FText::GetEmpty(); }
	virtual bool CanInteract_Implementation(APawn* InstigatorPawn) const { return true; }
	virtual void Interact_Implementation(APawn* InstigatorPawn) {}
	virtual FGameplayTag GetInteractionType_Implementation() const { return FGameplayTag(); }
};
