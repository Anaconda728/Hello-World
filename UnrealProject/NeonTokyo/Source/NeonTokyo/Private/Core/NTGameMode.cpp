#include "Core/NTGameMode.h"

#include "Player/NTCharacter.h"
#include "Player/NTPlayerController.h"

ANTGameMode::ANTGameMode()
{
	DefaultPawnClass = ANTCharacter::StaticClass();
	PlayerControllerClass = ANTPlayerController::StaticClass();
}
