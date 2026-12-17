#include "Missions/NTMissionSubsystem.h"

#include "Campaign/NTCampaignSubsystem.h"
#include "Engine/GameInstance.h"
#include "Missions/NTMissionDefinition.h"
#include "NeonTokyo.h"

void UNTMissionSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Collection.InitializeDependency<UNTCampaignSubsystem>();
	Super::Initialize(Collection);
}

UNTCampaignSubsystem* UNTMissionSubsystem::GetCampaign() const
{
	return GetGameInstance()->GetSubsystem<UNTCampaignSubsystem>();
}

FNTMissionState* UNTMissionSubsystem::FindActive(const FGameplayTag& MissionId, const TCHAR* Caller)
{
	FNTMissionState* State = Missions.Find(MissionId);
	if (!State || State->Status != ENTMissionStatus::Active)
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("%s: mission %s is not active"), Caller, *MissionId.ToString());
		return nullptr;
	}
	return State;
}

void UNTMissionSubsystem::SetStatus(FNTMissionState& State, ENTMissionStatus NewStatus)
{
	State.Status = NewStatus;
	const FGameplayTag Id = State.Definition->MissionId;
	UE_LOG(LogNeonTokyo, Log, TEXT("Mission %s -> %s"), *Id.ToString(),
		*UEnum::GetDisplayValueAsText(NewStatus).ToString());
	OnMissionStatusChanged.Broadcast(Id, NewStatus);
}

bool UNTMissionSubsystem::CanStartMission(const UNTMissionDefinition* Mission) const
{
	if (!Mission || !Mission->MissionId.IsValid())
	{
		return false;
	}
	// Failed missions can be retried (GDD §6: "a clear fail/retry loop").
	const ENTMissionStatus Status = GetMissionStatus(Mission->MissionId);
	if (Status != ENTMissionStatus::NotStarted && Status != ENTMissionStatus::Failed)
	{
		return false;
	}
	return GetCampaign()->HasAllFlags(Mission->RequiredFlags);
}

bool UNTMissionSubsystem::StartMission(UNTMissionDefinition* Mission)
{
	if (!CanStartMission(Mission))
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("StartMission: cannot start %s"),
			Mission ? *Mission->MissionId.ToString() : TEXT("<null>"));
		return false;
	}
	FNTMissionState& State = Missions.Add(Mission->MissionId, FNTMissionState());
	State.Definition = Mission;
	SetStatus(State, ENTMissionStatus::Active);
	return true;
}

bool UNTMissionSubsystem::ChooseApproach(FGameplayTag MissionId, FGameplayTag ApproachId)
{
	FNTMissionState* State = FindActive(MissionId, TEXT("ChooseApproach"));
	if (!State)
	{
		return false;
	}
	const FNTApproach* Approach = State->Definition->FindApproach(ApproachId);
	if (!Approach)
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("ChooseApproach: %s has no approach %s"), *MissionId.ToString(), *ApproachId.ToString());
		return false;
	}
	if (State->ChosenApproach == ApproachId)
	{
		return true;
	}
	State->ChosenApproach = ApproachId;
	GetCampaign()->ApplyConsequences(Approach->OnChosen);
	OnApproachChosen.Broadcast(MissionId, ApproachId);
	return true;
}

bool UNTMissionSubsystem::CompleteObjective(FGameplayTag MissionId, FGameplayTag ObjectiveId)
{
	FNTMissionState* State = FindActive(MissionId, TEXT("CompleteObjective"));
	if (!State)
	{
		return false;
	}
	if (!State->Definition->HasObjective(ObjectiveId))
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("CompleteObjective: %s has no objective %s"), *MissionId.ToString(), *ObjectiveId.ToString());
		return false;
	}
	if (State->CompletedObjectives.HasTagExact(ObjectiveId))
	{
		return true;
	}
	State->CompletedObjectives.AddTag(ObjectiveId);
	UE_LOG(LogNeonTokyo, Log, TEXT("Mission %s: objective %s complete"), *MissionId.ToString(), *ObjectiveId.ToString());
	OnObjectiveCompleted.Broadcast(MissionId, ObjectiveId);
	return true;
}

bool UNTMissionSubsystem::AreRequiredObjectivesComplete(FGameplayTag MissionId) const
{
	const FNTMissionState* State = Missions.Find(MissionId);
	if (!State || !State->Definition)
	{
		return false;
	}
	for (const FNTObjective& Objective : State->Definition->Objectives)
	{
		if (!Objective.bOptional && !State->CompletedObjectives.HasTagExact(Objective.Id))
		{
			return false;
		}
	}
	return true;
}

bool UNTMissionSubsystem::ResolveMission(FGameplayTag MissionId, FGameplayTag OutcomeId)
{
	FNTMissionState* State = FindActive(MissionId, TEXT("ResolveMission"));
	if (!State)
	{
		return false;
	}
	const FNTMissionOutcome* Outcome = State->Definition->FindOutcome(OutcomeId);
	if (!Outcome)
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("ResolveMission: %s has no outcome %s"), *MissionId.ToString(), *OutcomeId.ToString());
		return false;
	}
	if (!AreRequiredObjectivesComplete(MissionId))
	{
		UE_LOG(LogNeonTokyo, Warning, TEXT("ResolveMission: %s still has required objectives open"), *MissionId.ToString());
		return false;
	}
	State->Outcome = OutcomeId;
	// Copy before broadcasting: listeners may start new missions and reallocate the map.
	const FNTConsequences Consequences = Outcome->Consequences;
	SetStatus(*State, ENTMissionStatus::Completed);
	GetCampaign()->ApplyConsequences(Consequences);
	return true;
}

bool UNTMissionSubsystem::FailMission(FGameplayTag MissionId)
{
	FNTMissionState* State = FindActive(MissionId, TEXT("FailMission"));
	if (!State)
	{
		return false;
	}
	const FNTConsequences Consequences = State->Definition->FailureConsequences;
	SetStatus(*State, ENTMissionStatus::Failed);
	GetCampaign()->ApplyConsequences(Consequences);
	return true;
}

ENTMissionStatus UNTMissionSubsystem::GetMissionStatus(FGameplayTag MissionId) const
{
	const FNTMissionState* State = Missions.Find(MissionId);
	return State ? State->Status : ENTMissionStatus::NotStarted;
}

bool UNTMissionSubsystem::GetMissionState(FGameplayTag MissionId, FNTMissionState& OutState) const
{
	if (const FNTMissionState* State = Missions.Find(MissionId))
	{
		OutState = *State;
		return true;
	}
	return false;
}

TArray<FNTMissionState> UNTMissionSubsystem::GetActiveMissions() const
{
	TArray<FNTMissionState> Out;
	for (const TPair<FGameplayTag, FNTMissionState>& Pair : Missions)
	{
		if (Pair.Value.Status == ENTMissionStatus::Active)
		{
			Out.Add(Pair.Value);
		}
	}
	return Out;
}

FString UNTMissionSubsystem::DescribeState() const
{
	FString Out = TEXT("Missions:");
	for (const TPair<FGameplayTag, FNTMissionState>& Pair : Missions)
	{
		const FNTMissionState& S = Pair.Value;
		Out += FString::Printf(TEXT("\n  %s [%s] approach=%s outcome=%s objectives=%s"),
			*Pair.Key.ToString(),
			*UEnum::GetDisplayValueAsText(S.Status).ToString(),
			*S.ChosenApproach.ToString(),
			*S.Outcome.ToString(),
			*S.CompletedObjectives.ToStringSimple());
	}
	return Out;
}
