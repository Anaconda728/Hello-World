#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "NTInteractionComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTInteractionFocusChanged, AActor*, NewFocus, FText, Prompt);

/**
 * Lives on the player character. A few times a second it picks the best
 * INTInteractable in front of the player (near, in view, not behind a wall)
 * and broadcasts OnFocusChanged so WBP_InteractionPrompt can show/hide.
 */
UCLASS(ClassGroup = (NeonTokyo), meta = (BlueprintSpawnableComponent))
class NEONTOKYO_API UNTInteractionComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UNTInteractionComponent();

	/** Interact with the current focus. Returns false if nothing usable is focused. */
	UFUNCTION(BlueprintCallable, Category = "Interaction")
	bool TryInteract();

	UFUNCTION(BlueprintPure, Category = "Interaction")
	AActor* GetFocusedActor() const { return FocusedActor.Get(); }

	UPROPERTY(BlueprintAssignable, Category = "Interaction")
	FNTInteractionFocusChanged OnFocusChanged;

	/** Max distance (cm) from the pawn to an interactable's location. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction", meta = (ClampMin = "50"))
	float InteractionRange = 250.f;

	/** Cosine of the max angle between view direction and target. 0.5 = 60 degrees. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction", meta = (ClampMin = "-1", ClampMax = "1"))
	float MinViewDot = 0.5f;

	/** Seconds between focus scans. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Interaction", meta = (ClampMin = "0.0"))
	float ScanInterval = 0.1f;

	/** Channel used for the line-of-sight check. */
	UPROPERTY(EditAnywhere, Category = "Interaction")
	TEnumAsByte<ECollisionChannel> VisibilityChannel = ECC_Visibility;

	UPROPERTY(EditAnywhere, Category = "Interaction|Debug")
	bool bDrawDebug = false;

protected:
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

private:
	void UpdateFocus();
	AActor* FindBestInteractable() const;
	bool HasLineOfSight(const FVector& From, const AActor* Target) const;
	void GetViewPoint(FVector& OutLocation, FRotator& OutRotation) const;

	TWeakObjectPtr<AActor> FocusedActor;
	FText FocusedPrompt;
	float TimeSinceScan = 0.f;
};
