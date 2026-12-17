/** Gameplay tags — the shared vocabulary of factions, flags and mission ids. */
export const Faction = {
  StreetSyndicate: "Faction.StreetSyndicate",
  TechBrokers: "Faction.TechBrokers",
  CorpSecurity: "Faction.CorpSecurity",
  CorpBloc: "Faction.CorpBloc",
  Neighborhood: "Faction.Neighborhood",
} as const;

export const FactionName: Record<string, string> = {
  [Faction.StreetSyndicate]: "Street Syndicate",
  [Faction.TechBrokers]: "Tech Brokers",
  [Faction.CorpSecurity]: "Corp Security",
  [Faction.CorpBloc]: "Corporate Bloc",
  [Faction.Neighborhood]: "Neighbourhood",
};

export const Flag = {
  CheckedTerminal: "Flag.Slice.CheckedTerminal",
  MetContact: "Flag.Slice.MetContact",
  HasLockupCode: "Flag.Slice.HasLockupCode",
  ReadDrive: "Flag.Slice.ReadDrive",
  ContactBurned: "Flag.Slice.ContactBurned",
  SliceComplete: "Flag.Slice.Complete",
  LeadClinic: "Flag.Lead.ClinicDoctor",
  LeadBrokers: "Flag.Lead.BrokerNetwork",
  LeadSyndicate: "Flag.Lead.SyndicateWork",
} as const;

export const LeadName: Record<string, string> = {
  [Flag.LeadClinic]: "Dr. Ishida's back-alley clinic",
  [Flag.LeadBrokers]: "The Akihabara broker network",
  [Flag.LeadSyndicate]: "Steady work from Mori's syndicate",
};

export const Approach = {
  Social: "Approach.Social",
  Stealth: "Approach.Stealth",
  Technical: "Approach.Technical",
  Direct: "Approach.Direct",
} as const;
