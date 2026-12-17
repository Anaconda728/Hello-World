#include "Player/NTCharacter.h"

#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "EnhancedInputComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/SpringArmComponent.h"
#include "InputActionValue.h"
#include "Interaction/NTInteractionComponent.h"
#include "NeonTokyo.h"

ANTCharacter::ANTCharacter()
{
	PrimaryActorTick.bCanEverTick = false;

	GetCapsuleComponent()->InitCapsuleSize(42.f, 96.f);

	// Camera-relative movement: the character turns toward where it moves.
	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	UCharacterMovementComponent* MoveComp = GetCharacterMovement();
	MoveComp->bOrientRotationToMovement = true;
	MoveComp->RotationRate = FRotator(0.f, 540.f, 0.f);
	MoveComp->JumpZVelocity = 520.f;
	MoveComp->AirControl = 0.3f;
	MoveComp->MaxWalkSpeed = JogSpeed;
	MoveComp->MinAnalogWalkSpeed = 20.f;
	MoveComp->BrakingDecelerationWalking = 2000.f;
	MoveComp->BrakingDecelerationFalling = 1500.f;
	MoveComp->MaxWalkSpeedCrouched = CrouchSpeed;
	MoveComp->GetNavAgentPropertiesRef().bCanCrouch = true;
	MoveComp->SetCrouchedHalfHeight(60.f);

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = DefaultArmLength;
	CameraBoom->SocketOffset = FVector(0.f, 45.f, 60.f); // over-the-shoulder, keeps the crosshair/prompt clear
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 12.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->SetFieldOfView(80.f);

	Interaction = CreateDefaultSubobject<UNTInteractionComponent>(TEXT("Interaction"));
}

void ANTCharacter::BeginPlay()
{
	Super::BeginPlay();
	// Re-apply in case a Blueprint changed the tuning values after construction.
	GetCharacterMovement()->MaxWalkSpeedCrouched = CrouchSpeed;
	CameraBoom->TargetArmLength = DefaultArmLength;
	UpdateMaxSpeed();
}

void ANTCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!Input)
	{
		UE_LOG(LogNeonTokyo, Error, TEXT("%s needs Enhanced Input (see Config/DefaultInput.ini)."), *GetName());
		return;
	}

	auto BindIf = [this](const UInputAction* Action, const TCHAR* Name)
	{
		if (!Action)
		{
			UE_LOG(LogNeonTokyo, Warning, TEXT("%s: %s is not assigned in Class Defaults."), *GetName(), Name);
		}
		return Action != nullptr;
	};

	if (BindIf(MoveAction, TEXT("MoveAction")))
	{
		Input->BindAction(MoveAction, ETriggerEvent::Triggered, this, &ANTCharacter::Move);
	}
	if (BindIf(LookAction, TEXT("LookAction")))
	{
		Input->BindAction(LookAction, ETriggerEvent::Triggered, this, &ANTCharacter::Look);
	}
	if (BindIf(JumpAction, TEXT("JumpAction")))
	{
		Input->BindAction(JumpAction, ETriggerEvent::Started, this, &ACharacter::Jump);
		Input->BindAction(JumpAction, ETriggerEvent::Completed, this, &ACharacter::StopJumping);
	}
	if (BindIf(SprintAction, TEXT("SprintAction")))
	{
		Input->BindAction(SprintAction, ETriggerEvent::Started, this, &ANTCharacter::SprintStarted);
		Input->BindAction(SprintAction, ETriggerEvent::Completed, this, &ANTCharacter::SprintStopped);
	}
	if (WalkAction) // optional: gamepad users walk with a light stick push
	{
		Input->BindAction(WalkAction, ETriggerEvent::Started, this, &ANTCharacter::WalkStarted);
		Input->BindAction(WalkAction, ETriggerEvent::Completed, this, &ANTCharacter::WalkStopped);
	}
	if (BindIf(CrouchAction, TEXT("CrouchAction")))
	{
		Input->BindAction(CrouchAction, ETriggerEvent::Started, this, &ANTCharacter::ToggleCrouch);
	}
	if (BindIf(InteractAction, TEXT("InteractAction")))
	{
		Input->BindAction(InteractAction, ETriggerEvent::Started, this, &ANTCharacter::Interact);
	}
}

void ANTCharacter::Move(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	if (!Controller)
	{
		return;
	}
	const FRotator YawRotation(0.f, Controller->GetControlRotation().Yaw, 0.f);
	const FVector Forward = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::Y);
	AddMovementInput(Forward, Axis.Y);
	AddMovementInput(Right, Axis.X);
}

void ANTCharacter::Look(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	AddControllerYawInput(Axis.X);
	AddControllerPitchInput(Axis.Y);
}

void ANTCharacter::SprintStarted()
{
	bWantsSprint = true;
	if (bIsCrouched)
	{
		UnCrouch(); // sprinting out of a crouch feels better than ignoring the input
	}
	UpdateMaxSpeed();
}

void ANTCharacter::SprintStopped()
{
	bWantsSprint = false;
	UpdateMaxSpeed();
}

void ANTCharacter::WalkStarted()
{
	bWantsWalk = true;
	UpdateMaxSpeed();
}

void ANTCharacter::WalkStopped()
{
	bWantsWalk = false;
	UpdateMaxSpeed();
}

void ANTCharacter::ToggleCrouch()
{
	if (bIsCrouched)
	{
		UnCrouch();
	}
	else if (!GetCharacterMovement()->IsFalling())
	{
		bWantsSprint = false;
		UpdateMaxSpeed();
		Crouch();
	}
}

void ANTCharacter::UpdateMaxSpeed()
{
	GetCharacterMovement()->MaxWalkSpeed = bWantsSprint ? SprintSpeed : (bWantsWalk ? WalkSpeed : JogSpeed);
}

void ANTCharacter::OnStartCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust)
{
	Super::OnStartCrouch(HalfHeightAdjust, ScaledHalfHeightAdjust);
	CameraBoom->TargetArmLength = CrouchArmLength;
}

void ANTCharacter::OnEndCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust)
{
	Super::OnEndCrouch(HalfHeightAdjust, ScaledHalfHeightAdjust);
	CameraBoom->TargetArmLength = DefaultArmLength;
}

void ANTCharacter::Interact()
{
	Interaction->TryInteract();
}
