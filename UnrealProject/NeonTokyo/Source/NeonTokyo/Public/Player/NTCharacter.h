#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "NTCharacter.generated.h"

class UCameraComponent;
class UInputAction;
class UNTInteractionComponent;
class USpringArmComponent;
struct FInputActionValue;

/**
 * Third-person player character (GDD §6 "Movement and interaction"):
 * walk / jog / sprint / crouch / jump, camera boom, and the interaction
 * component. Make BP_NTCharacter from this, assign the mannequin mesh +
 * anim BP and the IA_* input actions in its Class Defaults.
 *
 * Gamepad: stick deflection gives walk -> jog naturally. Keyboard: hold
 * Walk to slow down, hold Sprint to run.
 */
UCLASS()
class NEONTOKYO_API ANTCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ANTCharacter();

	UFUNCTION(BlueprintPure, Category = "Interaction")
	UNTInteractionComponent* GetInteraction() const { return Interaction; }

	UFUNCTION(BlueprintPure, Category = "Movement")
	bool IsSprinting() const { return bWantsSprint; }

protected:
	virtual void BeginPlay() override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void OnStartCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust) override;
	virtual void OnEndCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust) override;

	void Move(const FInputActionValue& Value);
	void Look(const FInputActionValue& Value);
	void SprintStarted();
	void SprintStopped();
	void WalkStarted();
	void WalkStopped();
	void ToggleCrouch();
	void Interact();
	void UpdateMaxSpeed();

	// ---- Components ----
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Interaction")
	TObjectPtr<UNTInteractionComponent> Interaction;

	// ---- Input (assign IA_* assets in BP_NTCharacter) ----
	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> MoveAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> LookAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> JumpAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> SprintAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> WalkAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> CrouchAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> InteractAction;

	// ---- Tuning (cm/s). Tweak in BP, not here. ----
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float WalkSpeed = 180.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float JogSpeed = 420.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float SprintSpeed = 680.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float CrouchSpeed = 200.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera")
	float DefaultArmLength = 350.f;

	/** Boom length while crouched: pulls in slightly for tight interiors. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera")
	float CrouchArmLength = 280.f;

private:
	bool bWantsSprint = false;
	bool bWantsWalk = false;
};
