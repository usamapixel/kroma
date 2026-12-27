import { ArrowUpRight } from "lucide-react";
import {
  formatEntityDetail,
  getExternalProviderLabel,
  isSafeHttpUrl,
} from "@/lib/connection-labels";
import type {
  ExternalIdentifierRecord,
  WorkCharacterEntry,
  WorkCreatorCredit,
  WorkFranchiseEntry,
  WorkOrganizationCredit,
  WorkUniverseEntry,
} from "@/types/media";

interface DossierEntityLedgerProps {
  primaryCreator: string;
  creators: WorkCreatorCredit[];
  organizations: WorkOrganizationCredit[];
  franchises: WorkFranchiseEntry[];
  universes: WorkUniverseEntry[];
  characters: WorkCharacterEntry[];
  externalIdentifiers: ExternalIdentifierRecord[];
}

interface SecondaryCreditRow {
  key: string;
  name: string;
  nativeName?: string;
  roleLabel: string;
}

export function DossierEntityLedger({
  primaryCreator,
  creators,
  organizations,
  franchises,
  universes,
  characters,
  externalIdentifiers,
}: DossierEntityLedgerProps) {
  // Exclude only the single primary credit already rendered in the top specs ledger
  let skippedPrimary = false;
  const secondaryCredits: SecondaryCreditRow[] = [];

  for (const entry of creators) {
    if (!skippedPrimary && entry.isPrimary && entry.name === primaryCreator) {
      skippedPrimary = true;
      continue;
    }
    secondaryCredits.push({
      key: `creator:${entry.id}:${entry.role}`,
      name: entry.name,
      nativeName: entry.nativeName,
      roleLabel: formatEntityDetail(entry.role) ?? entry.role,
    });
  }

  for (const entry of organizations) {
    if (!skippedPrimary && entry.isPrimary && entry.name === primaryCreator) {
      skippedPrimary = true;
      continue;
    }
    secondaryCredits.push({
      key: `org:${entry.id}:${entry.role}`,
      name: entry.name,
      nativeName: entry.nativeName,
      roleLabel: formatEntityDetail(entry.role) ?? entry.role,
    });
  }

  const safeExternalIds = externalIdentifiers.filter((ext) =>
    isSafeHttpUrl(ext.externalUrl)
  );

  const hasLineage = franchises.length > 0 || universes.length > 0;
  const hasCredits = secondaryCredits.length > 0;
  const hasCharacters = characters.length > 0;
  const hasRegistries = safeExternalIds.length > 0;

  if (!hasLineage && !hasCredits && !hasCharacters && !hasRegistries) {
    return null;
  }

  return (
    <div className="mt-10 space-y-6 border-t border-[#121110]/25 pt-8">
      {/* Franchise & Continuity */}
      {hasLineage ? (
        <div>
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#544F46]">
            {"//"} Franchise &amp; Continuity
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {franchises.map((fr) => {
              const role = formatEntityDetail(fr.entryRole);
              return (
                <span
                  key={`frn:${fr.id}`}
                  className="inline-flex items-center gap-2 border border-[#121110] bg-[#FAF7F0] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#121110]"
                >
                  <span className="bg-[#121110] px-1.5 py-0.5 text-[9px] font-bold text-[#F3EDE2]">
                    FRN
                  </span>
                  <span className="font-semibold">{fr.name}</span>
                  {role ? <span className="text-[#544F46]">({role})</span> : null}
                </span>
              );
            })}
            {universes.map((uni) => {
              const continuity = formatEntityDetail(uni.continuity);
              return (
                <span
                  key={`uni:${uni.id}`}
                  className="inline-flex items-center gap-2 border border-[#121110]/45 bg-[#E7DFD0]/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#121110]"
                >
                  <span className="bg-[#153EE8] px-1.5 py-0.5 text-[9px] font-bold text-[#FAF7F0]">
                    UNI
                  </span>
                  <span className="font-semibold">{uni.name}</span>
                  {continuity ? (
                    <span className="text-[#544F46]">({continuity})</span>
                  ) : null}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Additional Credits */}
      {hasCredits ? (
        <div>
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#544F46]">
            {"//"} Additional Credits
          </p>
          <ul className="divide-y divide-[#121110]/15 border-y border-[#121110]/20">
            {secondaryCredits.map((credit) => (
              <li
                key={credit.key}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
              >
                <span className="font-semibold text-[#121110]">
                  {credit.name}
                  {credit.nativeName ? (
                    <span className="ml-2 font-normal text-[#544F46]">
                      {credit.nativeName}
                    </span>
                  ) : null}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#544F46]">
                  {credit.roleLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Key Characters */}
      {hasCharacters ? (
        <div>
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#544F46]">
            {"//"} Key Characters
          </p>
          <div className="space-y-3">
            {characters.map((ch) => {
              const roleLabel = formatEntityDetail(ch.role);
              const distinctAliases = ch.aliases.filter((a) => {
                const norm = a.alias.trim().toLowerCase();
                return (
                  norm !== ch.canonicalName.trim().toLowerCase() &&
                  norm !== (ch.nativeName?.trim().toLowerCase() ?? "")
                );
              });

              return (
                <div
                  key={ch.id}
                  className="border border-[#121110]/25 bg-[#FAF7F0] p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-display text-2xl leading-none text-[#121110]">
                        {ch.canonicalName}
                      </span>
                      {ch.nativeName ? (
                        <span className="ml-2 text-xs text-[#544F46]">
                          {ch.nativeName}
                        </span>
                      ) : null}
                    </div>
                    {roleLabel ? (
                      <span className="border border-[#121110]/30 bg-[#E7DFD0] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-[#121110]">
                        {roleLabel}
                      </span>
                    ) : null}
                  </div>

                  {ch.summary ? (
                    <p className="mt-2 text-xs leading-relaxed text-[#3D3A34]">
                      {ch.summary}
                    </p>
                  ) : null}

                  {distinctAliases.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#544F46]">
                        Aliases:
                      </span>
                      {distinctAliases.map((a) => {
                        const typeLabel = formatEntityDetail(a.aliasType);
                        return (
                          <span
                            key={`${ch.id}:${a.alias}`}
                            className="border border-[#121110]/20 bg-[#F3EDE2] px-2 py-0.5 font-mono text-[10px] text-[#3D3A34]"
                          >
                            {a.alias}
                            {typeLabel ? (
                              <span className="ml-1 text-[#544F46]">
                                ({typeLabel})
                              </span>
                            ) : null}
                          </span>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* External Registries */}
      {hasRegistries ? (
        <div>
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#544F46]">
            {"//"} External Registries
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {safeExternalIds.map((ext) => (
              <a
                key={`${ext.provider}:${ext.externalId}`}
                href={ext.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#121110]/30 bg-[#FAF7F0] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#153EE8] transition hover:border-[#153EE8] hover:bg-[#153EE8] hover:text-[#FAF7F0] lg:min-h-0"
              >
                <span className="font-semibold">
                  {getExternalProviderLabel(ext.provider)}
                </span>
                <span className="opacity-70 tabular-index">
                  {ext.externalId}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
