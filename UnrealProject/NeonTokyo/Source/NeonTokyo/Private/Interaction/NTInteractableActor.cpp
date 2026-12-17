#include "Interaction/NTInteractableActor.h"

#include "Campaign/NTCampaignSubsystem.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/CollisionProfile.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"

ANTInteractableActor::ANTInteractableActor()
{
	PrimaryActorTick.bCanEverTick = false;

	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetCollisionProfileName(UCollisionProfile::BlockAll_ProfileName);
	SetRootComponent(Mesh);
}

FText ANTInteractableActor::GetInteractionPrompt_Implementation(APawn* InstigatorPawn) const
{
	return Prompt;
}

bool ANTInteractableActor::CanInteract_Implementation(APawn* InstigatorPawn) const
{
	if (!bInteractionEnabled)
	{
		return false;
	}
	if (RequiredFlag.IsValid())
	{
		const UGameInstance* GI = GetGameInstance();
		const UNTCampaignSubsystem* Campaign = GI ? GI->GetSubsystem<UNTCampaignSubsystem>() : nullptr;
		if (!Campaign || !Campaign->HasFlag(RequiredFlag))
		{
			return false;
		}
	}
	return true;
}

void ANTInteractableActor::Interact_Implementation(APawn* InstigatorPawn)
{
	if (bSingleUse)
	{
		bInteractionEnabled = false;
	}
	ReceiveInteracted(InstigatorPawn);
	OnInteractedEvent.Broadcast(this, InstigatorPawn);
}

FGameplayTag ANTInteractableActor::GetInteractionType_Implementation() const
{
	return InteractionType;
}
