#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "NTGameMode.generated.h"

/**
 * Base game mode. Make BP_NTGameMode from it and set Default Pawn Class to
 * BP_NTCharacter and Player Controller Class to BP_NTPlayerController.
 */
UCLASS()
class NEONTOKYO_API ANTGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ANTGameMode();
};
