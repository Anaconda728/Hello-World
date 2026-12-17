#include "Player/NTPlayerController.h"

#include "Core/NTCheatManager.h"
#include "EnhancedInputSubsystems.h"
#include "Engine/LocalPlayer.h"
#include "InputMappingContext.h"
#include "NeonTokyo.h"

ANTPlayerController::ANTPlayerController()
{
	CheatClass = UNTCheatManager::StaticClass();
}

void ANTPlayerController::BeginPlay()
{
	Super::BeginPlay();

	if (!IsLocalController())
	{
		return;
	}
	if (!DefaultMappingContext)
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("%s: DefaultMappingContext not set; assign IMC_Default in BP_NTPlayerController."), *GetName());
		return;
	}
	if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer()))
	{
		Subsystem->AddMappingContext(DefaultMappingContext, 0);
	}
}
