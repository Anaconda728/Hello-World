#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Interaction/NTInteractable.h"
#include "NTInteractableActor.generated.h"

class UStaticMeshComponent;
class ANTInteractableActor;

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTInteracted, ANTInteractableActor*, Interactable, APawn*, InstigatorPawn);

/**
 * Convenience base for simple world interactables (BP_Interactable_Door,
 * BP_Interactable_Terminal, BP_Interactable_VendingMachine...). Set the
 * prompt and type in the Details panel, then implement OnInteracted in the
 * child Blueprint. Anything more complex can implement INTInteractable directly.
 */
UCLASS(Abstract, Blueprintable)
class NEONTOKYO_API ANTInteractableActor : public AActor, public INTInteractable
{
	GENERATED_BODY()

public:
	ANTInteractableActor();

	// INTInteractable
	virtual FText GetInteractionPrompt_Implementation(APawn* InstigatorPawn) const override;
	virtual bool CanInteract_Implementation(APawn* InstigatorPawn) const override;
	virtual void Interact_Implementation(APawn* InstigatorPawn) override;
	virtual FGameplayTag GetInteractionType_Implementation() const override;

	UFUNCTION(BlueprintCallable, Category = "Interaction")
	void SetInteractionEnabled(bool bEnabled) { bInteractionEnabled = bEnabled; }

	UPROPERTY(BlueprintAssignable, Category = "Interaction")
	FNTInteracted OnInteractedEvent;

protected:
	/** Blueprint hook: what actually happens (open the door, show the terminal UI...). */
	UFUNCTION(BlueprintImplementableEvent, Category = "Interaction", meta = (DisplayName = "On Interacted"))
	void ReceiveInteracted(APawn* InstigatorPawn);

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	TObjectPtr<UStaticMeshComponent> Mesh;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction")
	FText Prompt = NSLOCTEXT("NeonTokyo", "DefaultPrompt", "Use");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction", meta = (Categories = "Interaction"))
	FGameplayTag InteractionType;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction")
	bool bInteractionEnabled = true;

	/** If set, interacting once disables further interaction (pickups, one-shot clues). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction")
	bool bSingleUse = false;

	/** World flag (Flag.*) required before this can be used, e.g. a key or a contact's trust. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction", meta = (Categories = "Flag"))
	FGameplayTag RequiredFlag;
};
