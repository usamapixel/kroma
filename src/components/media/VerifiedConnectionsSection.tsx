import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategoryPresentation } from "@/lib/category-registry";
import {
  formatEntityDetail,
  getEvidenceTypeLabel,
  getSharedEntityKindLabel,
  getVerifiedConnectionLabel,
  isSafeHttpUrl,
} from "@/lib/connection-labels";
import type {
  CategoryMeta,
  SharedEntityConnection,
  VerifiedConnectionRecord,
} from "@/types/media";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { MediaArtwork } from "@/components/media/MediaArtwork";
import {
  CrossMediaGraph,
  type VerifiedConnectionEdge,
  type VerifiedRelationType,
} from "@/components/kroma/CrossMediaGraph";
import { KROMA_CATEGORIES, type KromaCategory } from "@/lib/kroma-categories";

interface VerifiedConnectionsSectionProps {
  verifiedConnections: VerifiedConnectionRecord[];
  sharedEntityWorks: SharedEntityConnection[];
  categoryList: CategoryMeta[];
  centerTitle?: string;
  centerCategory?: string;
}

function toSafeKromaCategory(raw: string): KromaCategory {
  return raw in KROMA_CATEGORIES ? (raw as KromaCategory) : "movies";
}

const KNOWN_RELATION_TYPES = new Set<VerifiedRelationType>([
  "adaptation_of",
  "sequel_to",
  "prequel_to",
  "spinoff_of",
  "same_universe",
  "shared_character",
  "documented_influence",
  "soundtrack_for",
  "remake_of",
  "companion_work",
]);

export function VerifiedConnectionsSection({
  verifiedConnections,
  sharedEntityWorks,
  categoryList,
  centerTitle,
  centerCategory,
}: VerifiedConnectionsSectionProps) {
  if (verifiedConnections.length === 0 && sharedEntityWorks.length === 0) {
    return null;
  }

  const graphEdges: VerifiedConnectionEdge[] = verifiedConnections
    .filter((conn) => KNOWN_RELATION_TYPES.has(conn.relationType as VerifiedRelationType))
    .map((conn) => ({
      target_slug: conn.work.slug,
      target_title: conn.work.title,
      target_category: toSafeKromaCategory(conn.work.category),
      relation_type: conn.relationType as VerifiedRelationType,
      evidence_summary: conn.explanation,
    }));

  return (
    <section
      aria-labelledby="verified-lineage-heading"
      className="border-t-2 border-[#121110] bg-[#FAF7F0]"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
        <div id="verified-lineage-heading">
          <SectionHeader
            folio="V"
            eyebrow="Verified Connections & Shared Lineage"
            title={
              <>
                Official <em className="text-[#153EE8]">lineage</em>
              </>
            }
            description="Documented canonical relationships and catalog works linked through shared creators, studios, franchises, universes, or characters."
          />
        </div>

        {/* 1. Explicit Verified Connections */}
        {verifiedConnections.length > 0 ? (
          <div className={sharedEntityWorks.length > 0 ? "mb-14" : ""}>
            {centerTitle && centerCategory && graphEdges.length > 0 ? (
              <CrossMediaGraph
                variant="editorial"
                centerTitle={centerTitle}
                centerCategory={toSafeKromaCategory(centerCategory)}
                connections={graphEdges}
              />
            ) : null}

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#121110] pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="border border-[#121110] bg-[#D6E23B] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#121110]">
                  Official · Verified
                </span>
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#121110]">
                  Documented Relationships
                </h3>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#656057] tabular-index">
                {verifiedConnections.length}{" "}
                {verifiedConnections.length === 1 ? "Entry" : "Entries"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {verifiedConnections.map((conn) => {
                const rel = getVerifiedConnectionLabel(
                  conn.relationType,
                  conn.direction
                );
                const category = getCategoryPresentation(
                  conn.work.category,
                  categoryList
                );
                const hasSafeUrl = isSafeHttpUrl(conn.evidenceUrl);

                return (
                  <article
                    key={conn.id}
                    className="group flex h-full flex-col justify-between border-[1.5px] border-[#121110] bg-[#F3EDE2] p-5 transition hover:border-[#153EE8]"
                  >
                    <div className="flex items-start gap-4 sm:gap-5">
                      <Link
                        href={`/media/${conn.work.slug}`}
                        className="w-24 shrink-0 sm:w-28"
                      >
                        <MediaArtwork
                          item={conn.work}
                          aspect="poster"
                          sizes="(max-width: 640px) 96px, 112px"
                        />
                      </Link>

                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 bg-[#153EE8] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FAF7F0]">
                            <span>{rel.badgeCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{rel.label}</span>
                          </span>
                          <span
                            className={`font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${category.accentClass}`}
                          >
                            {category.label}
                          </span>
                          {conn.work.year > 0 ? (
                            <span className="font-mono text-[10px] text-[#656057] tabular-index">
                              {conn.work.year}
                            </span>
                          ) : null}
                        </div>

                        <Link
                          href={`/media/${conn.work.slug}`}
                          className="block transition-colors hover:text-[#153EE8]"
                        >
                          <h4 className="font-display text-2xl leading-[1.02] tracking-[-0.015em] text-[#121110] group-hover:text-[#153EE8] sm:text-3xl">
                            {conn.work.title}
                          </h4>
                        </Link>

                        <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46]">
                          {conn.work.creator}
                          <span className="mx-1.5 text-[#121110]/30">/</span>
                          <span className="tabular-index">
                            {conn.work.artwork.editionCode}
                          </span>
                        </p>

                        {conn.explanation ? (
                          <p className="mt-3 text-sm leading-relaxed text-[#3D3A34]">
                            {conn.explanation}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#121110]/20 pt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46]">
                      <span className="min-w-0">
                        Evidence · {getEvidenceTypeLabel(conn.evidenceType)} —{" "}
                        <span className="font-semibold text-[#121110]">
                          {conn.evidenceSource}
                        </span>
                      </span>

                      {hasSafeUrl ? (
                        <a
                          href={conn.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 font-semibold text-[#153EE8] transition hover:text-[#121110] lg:min-h-0"
                        >
                          <span className="border-b border-[#153EE8] pb-0.5 hover:border-[#121110]">
                            Source
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* 2. Derived Shared-Entity Relationships */}
        {sharedEntityWorks.length > 0 ? (
          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#121110]/30 pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="border border-[#121110] bg-[#FAF7F0] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#121110]">
                  Derived · Shared Credits &amp; Worlds
                </span>
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#121110]">
                  Relational Lineage
                </h3>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#656057] tabular-index">
                {sharedEntityWorks.length}{" "}
                {sharedEntityWorks.length === 1 ? "Work" : "Works"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {sharedEntityWorks.map((entry) => {
                const category = getCategoryPresentation(
                  entry.work.category,
                  categoryList
                );

                return (
                  <article
                    key={entry.work.slug}
                    className="group flex h-full flex-col justify-between border border-[#121110]/25 bg-[#F3EDE2] p-4 transition hover:border-[#121110]"
                  >
                    <Link
                      href={`/media/${entry.work.slug}`}
                      className="flex items-start gap-4"
                    >
                      <div className="w-20 shrink-0 sm:w-24">
                        <MediaArtwork
                          item={entry.work}
                          aspect="poster"
                          sizes="(max-width: 640px) 80px, 96px"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                          <span
                            className={`font-semibold ${category.accentClass}`}
                          >
                            {category.label}
                          </span>
                          {entry.work.year > 0 ? (
                            <span className="text-[#656057] tabular-index">
                              {entry.work.year}
                            </span>
                          ) : null}
                        </div>

                        <h4 className="font-display text-2xl leading-[1.04] tracking-[-0.015em] text-[#121110] transition-colors group-hover:text-[#153EE8]">
                          {entry.work.title}
                        </h4>

                        <p className="mt-1.5 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46]">
                          {entry.work.creator}
                        </p>
                      </div>
                    </Link>

                    <div className="mt-4 space-y-2 border-t border-[#121110]/15 pt-3">
                      {entry.reasons.map((reason) => {
                        const meta = getSharedEntityKindLabel(reason.kind);
                        const detailLabel = formatEntityDetail(reason.detail);

                        return (
                          <div
                            key={`${reason.kind}:${reason.entityId}`}
                            className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] tracking-[0.08em] text-[#3D3A34]"
                          >
                            <span className="bg-[#121110] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#F3EDE2]">
                              {meta.badgeCode}
                            </span>
                            <span className="uppercase text-[#544F46]">
                              {meta.label}:
                            </span>
                            <span className="font-semibold text-[#121110]">
                              {reason.entityName}
                            </span>
                            {detailLabel ? (
                              <span className="text-[#656057]">
                                ({detailLabel})
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
