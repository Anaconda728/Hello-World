#include "Missions/NTMissionDefinition.h"

#if WITH_EDITOR
#include "Misc/DataValidation.h"
#endif

#define LOCTEXT_NAMESPACE "NTMissionDefinition"

FPrimaryAssetId UNTMissionDefinition::GetPrimaryAssetId() const
{
	return FPrimaryAssetId(TEXT("Mission"), GetFName());
}

const FNTMissionOutcome* UNTMissionDefinition::FindOutcome(const FGameplayTag& OutcomeId) const
{
	return Outcomes.FindByPredicate([&](const FNTMissionOutcome& O) { return O.Id == OutcomeId; });
}

const FNTApproach* UNTMissionDefinition::FindApproach(const FGameplayTag& ApproachId) const
{
	return Approaches.FindByPredicate([&](const FNTApproach& A) { return A.Id == ApproachId; });
}

bool UNTMissionDefinition::HasObjective(const FGameplayTag& ObjectiveId) const
{
	return Objectives.ContainsByPredicate([&](const FNTObjective& O) { return O.Id == ObjectiveId; });
}

#if WITH_EDITOR
EDataValidationResult UNTMissionDefinition::IsDataValid(FDataValidationContext& Context) const
{
	EDataValidationResult Result = Super::IsDataValid(Context);

	if (!MissionId.IsValid())
	{
		Context.AddError(LOCTEXT("NoId", "MissionId is not set."));
		Result = EDataValidationResult::Invalid;
	}
	if (Objectives.IsEmpty())
	{
		Context.AddError(LOCTEXT("NoObjectives", "A mission needs at least one objective."));
		Result = EDataValidationResult::Invalid;
	}
	if (Outcomes.IsEmpty())
	{
		Context.AddError(LOCTEXT("NoOutcomes", "A mission needs at least one outcome."));
		Result = EDataValidationResult::Invalid;
	}
	if (Approaches.Num() < 2)
	{
		Context.AddWarning(LOCTEXT("FewApproaches", "GDD §8: aim for at least two viable approaches."));
	}

	TSet<FGameplayTag> Seen;
	for (const FNTObjective& O : Objectives)
	{
		bool bDuplicate = false;
		Seen.Add(O.Id, &bDuplicate);
		if (!O.Id.IsValid() || bDuplicate)
		{
			Context.AddError(LOCTEXT("BadObjective", "Every objective needs a unique, valid Id."));
			Result = EDataValidationResult::Invalid;
		}
	}
	return Result;
}
#endif

#undef LOCTEXT_NAMESPACE
