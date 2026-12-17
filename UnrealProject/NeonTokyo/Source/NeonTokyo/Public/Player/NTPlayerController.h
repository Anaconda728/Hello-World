#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "NTPlayerController.generated.h"

class UInputMappingContext;

/** Adds the default Enhanced Input mapping context and installs the NT cheat manager. */
UCLASS()
class NEONTOKYO_API ANTPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	ANTPlayerController();

protected:
	virtual void BeginPlay() override;

	/** IMC_Default (keyboard/mouse + gamepad in one context; GDD §10 input abstraction). */
	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputMappingContext> DefaultMappingContext;
};
