using UnrealBuildTool;

public class NeonTokyoTarget : TargetRules
{
	public NeonTokyoTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("NeonTokyo");
	}
}
