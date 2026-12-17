using UnrealBuildTool;

public class NeonTokyoEditorTarget : TargetRules
{
	public NeonTokyoEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("NeonTokyo");
	}
}
