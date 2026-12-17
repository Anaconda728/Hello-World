#include "Interaction/NTInteractionComponent.h"

#include "Interaction/NTInteractable.h"
#include "NeonTokyo.h"

#include "CollisionQueryParams.h"
#include "DrawDebugHelpers.h"
#include "Engine/OverlapResult.h"
#include "Engine/World.h"
#include "GameFramework/Controller.h"
#include "GameFramework/Pawn.h"

UNTInteractionComponent::UNTInteractionComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.bStartWithTickEnabled = true;
}

void UNTInteractionComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	// Only the locally controlled player needs a focus prompt.
	const APawn* Pawn = Cast<APawn>(GetOwner());
	if (!Pawn || !Pawn->IsLocallyControlled())
	{
		return;
	}

	TimeSinceScan += DeltaTime;
	if (TimeSinceScan >= ScanInterval)
	{
		TimeSinceScan = 0.f;
		UpdateFocus();
	}
}

void UNTInteractionComponent::GetViewPoint(FVector& OutLocation, FRotator& OutRotation) const
{
	const APawn* Pawn = Cast<APawn>(GetOwner());
	if (Pawn && Pawn->GetController())
	{
		// For a player this is the camera; the third-person view decides what "in front" means.
		Pawn->GetController()->GetPlayerViewPoint(OutLocation, OutRotation);
	}
	else
	{
		GetOwner()->GetActorEyesViewPoint(OutLocation, OutRotation);
	}
}

bool UNTInteractionComponent::HasLineOfSight(const FVector& From, const AActor* Target) const
{
	FCollisionQueryParams Params(SCENE_QUERY_STAT(NTInteractionLOS), /*bTraceComplex*/ false, GetOwner());
	FHitResult Hit;
	const bool bBlocked = GetWorld()->LineTraceSingleByChannel(Hit, From, Target->GetActorLocation(), VisibilityChannel, Params);
	return !bBlocked || Hit.GetActor() == Target;
}

AActor* UNTInteractionComponent::FindBestInteractable() const
{
	const APawn* Pawn = Cast<APawn>(GetOwner());
	UWorld* World = GetWorld();
	if (!Pawn || !World)
	{
		return nullptr;
	}

	FVector ViewLoc;
	FRotator ViewRot;
	GetViewPoint(ViewLoc, ViewRot);
	const FVector ViewDir = ViewRot.Vector();
	const FVector PawnLoc = Pawn->GetActorLocation();

	TArray<FOverlapResult> Overlaps;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(NTInteractionScan), false, GetOwner());
	FCollisionObjectQueryParams ObjectParams;
	ObjectParams.AddObjectTypesToQuery(ECC_WorldStatic);
	ObjectParams.AddObjectTypesToQuery(ECC_WorldDynamic);
	ObjectParams.AddObjectTypesToQuery(ECC_Pawn);
	ObjectParams.AddObjectTypesToQuery(ECC_PhysicsBody);
	ObjectParams.AddObjectTypesToQuery(ECC_Vehicle);
	World->OverlapMultiByObjectType(Overlaps, PawnLoc, FQuat::Identity, ObjectParams,
		FCollisionShape::MakeSphere(InteractionRange), Params);

	AActor* Best = nullptr;
	float BestScore = -FLT_MAX;
	TSet<const AActor*> Seen;
	APawn* MutablePawn = const_cast<APawn*>(Pawn);

	for (const FOverlapResult& Overlap : Overlaps)
	{
		AActor* Candidate = Overlap.GetActor();
		if (!Candidate || Seen.Contains(Candidate) || !Candidate->Implements<UNTInteractable>())
		{
			continue;
		}
		Seen.Add(Candidate);

		if (!INTInteractable::Execute_CanInteract(Candidate, MutablePawn))
		{
			continue;
		}

		const FVector ToTarget = Candidate->GetActorLocation() - PawnLoc;
		const float Distance = ToTarget.Size();
		if (Distance > InteractionRange)
		{
			continue;
		}

		const FVector FromView = (Candidate->GetActorLocation() - ViewLoc).GetSafeNormal();
		const float ViewDot = FVector::DotProduct(ViewDir, FromView);
		if (ViewDot < MinViewDot)
		{
			continue;
		}

		if (!HasLineOfSight(PawnLoc, Candidate))
		{
			continue;
		}

		// Prefer what the player is looking at, then what is closest.
		const float Score = ViewDot * 2.f - Distance / InteractionRange;
		if (Score > BestScore)
		{
			BestScore = Score;
			Best = Candidate;
		}
	}

	if (bDrawDebug)
	{
		DrawDebugSphere(World, PawnLoc, InteractionRange, 16, FColor::Cyan, false, ScanInterval);
		if (Best)
		{
			DrawDebugLine(World, PawnLoc, Best->GetActorLocation(), FColor::Green, false, ScanInterval, 0, 2.f);
		}
	}
	return Best;
}

void UNTInteractionComponent::UpdateFocus()
{
	AActor* NewFocus = FindBestInteractable();
	APawn* Pawn = Cast<APawn>(GetOwner());

	FText NewPrompt;
	if (NewFocus)
	{
		NewPrompt = INTInteractable::Execute_GetInteractionPrompt(NewFocus, Pawn);
	}

	// Re-broadcast when the prompt text changes too (e.g. a price after reputation shifts).
	if (NewFocus != FocusedActor.Get() || !NewPrompt.EqualTo(FocusedPrompt))
	{
		FocusedActor = NewFocus;
		FocusedPrompt = NewPrompt;
		OnFocusChanged.Broadcast(NewFocus, NewPrompt);
	}
}

bool UNTInteractionComponent::TryInteract()
{
	// Re-validate: the world may have changed since the last scan.
	UpdateFocus();

	AActor* Target = FocusedActor.Get();
	APawn* Pawn = Cast<APawn>(GetOwner());
	if (!Target || !Pawn || !INTInteractable::Execute_CanInteract(Target, Pawn))
	{
		return false;
	}

	UE_LOG(LogNeonTokyo, Verbose, TEXT("%s interacts with %s"), *Pawn->GetName(), *Target->GetName());
	INTInteractable::Execute_Interact(Target, Pawn);

	// The interaction may have disabled the target (single use); refresh the prompt now.
	UpdateFocus();
	return true;
}
