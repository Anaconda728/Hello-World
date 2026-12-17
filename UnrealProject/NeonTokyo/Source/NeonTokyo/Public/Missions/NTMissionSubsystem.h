#pragma once

#include "CoreMinimal.h"
#include "GameplayTagContainer.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "NTMissionSubsystem.generated.h"

class UNTMissionDefinition;
class UNTCampaignSubsystem;

UENUM(BlueprintType)
enum class ENTMissionStatus : uint8
{
	NotStarted,
	Active,
	Completed,
	Failed
};

USTRUCT(BlueprintType)
struct NEONTOKYO_API FNTMissionState
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly, Category = "Mission")
	TObjectPtr<UNTMissionDefinition> Definition = nullptr;

	UPROPERTY(BlueprintReadOnly, Category = "Mission")
	ENTMissionStatus Status = ENTMissionStatus::NotStarted;

	UPROPERTY(BlueprintReadOnly, Category = "Mission")
	FGameplayTag ChosenApproach;

	UPROPERTY(BlueprintReadOnly, Category = "Mission")
	FGameplayTagContainer CompletedObjectives;

	UPROPERTY(BlueprintReadOnly, Category = "Mission")
	FGameplayTag Outcome;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTMissionStatusChanged, FGameplayTag, MissionId, ENTMissionStatus, NewStatus);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTObjectiveCompleted, FGameplayTag, MissionId, FGameplayTag, ObjectiveId);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FNTApproachChosen, FGameplayTag, MissionId, FGameplayTag, ApproachId);

/**
 * Mission state machine: NotStarted -> Active -> Completed | Failed.
 * Contacts start missions, world actors complete objectives, and the final
 * choice resolves an Outcome whose consequences go to UNTCampaignSubsystem.
 * Every call validates against the definition and logs why it refused, so a
 * miswired Blueprint is obvious in the Output Log.
 */
UCLASS()
class NEONTOKYO_API UNTMissionSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	UFUNCTION(BlueprintPure, Category = "Missions")
	bool CanStartMission(const UNTMissionDefinition* Mission) const;

	UFUNCTION(BlueprintCallable, Category = "Missions")
	bool StartMission(UNTMissionDefinition* Mission);

	UFUNCTION(BlueprintCallable, Category = "Missions")
	bool ChooseApproach(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId,
		UPARAM(meta = (Categories = "Approach")) FGameplayTag ApproachId);

	UFUNCTION(BlueprintCallable, Category = "Missions")
	bool CompleteObjective(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId,
		UPARAM(meta = (Categories = "Objective")) FGameplayTag ObjectiveId);

	/** True when every non-optional objective is complete. */
	UFUNCTION(BlueprintPure, Category = "Missions")
	bool AreRequiredObjectivesComplete(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId) const;

	/** Ends the mission successfully with one of its authored outcomes and applies its consequences. */
	UFUNCTION(BlueprintCallable, Category = "Missions")
	bool ResolveMission(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId,
		UPARAM(meta = (Categories = "Outcome")) FGameplayTag OutcomeId);

	UFUNCTION(BlueprintCallable, Category = "Missions")
	bool FailMission(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId);

	UFUNCTION(BlueprintPure, Category = "Missions")
	ENTMissionStatus GetMissionStatus(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId) const;

	UFUNCTION(BlueprintPure, Category = "Missions")
	bool GetMissionState(UPARAM(meta = (Categories = "Mission")) FGameplayTag MissionId, FNTMissionState& OutState) const;

	UFUNCTION(BlueprintPure, Category = "Missions")
	TArray<FNTMissionState> GetActiveMissions() const;

	UFUNCTION(BlueprintPure, Category = "Missions|Debug")
	FString DescribeState() const;

	UPROPERTY(BlueprintAssignable, Category = "Missions")
	FNTMissionStatusChanged OnMissionStatusChanged;

	UPROPERTY(BlueprintAssignable, Category = "Missions")
	FNTObjectiveCompleted OnObjectiveCompleted;

	UPROPERTY(BlueprintAssignable, Category = "Missions")
	FNTApproachChosen OnApproachChosen;

private:
	FNTMissionState* FindActive(const FGameplayTag& MissionId, const TCHAR* Caller);
	UNTCampaignSubsystem* GetCampaign() const;
	void SetStatus(FNTMissionState& State, ENTMissionStatus NewStatus);

	UPROPERTY()
	TMap<FGameplayTag, FNTMissionState> Missions;
};
