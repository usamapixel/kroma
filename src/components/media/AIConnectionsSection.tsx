import Link from "next/link";
import { getCategoryPresentation } from "@/lib/category-registry";
import {
  extractEvidenceSignals,
  getAiSimilarityLabel,
  getConfidenceBand,
} from "@/lib/connection-labels";
import type { AiConnectionRecord, CategoryMeta } from "@/types/media";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { MediaArtwork } from "@/components/media/MediaArtwork";

interface AIConnectionsSectionProps {
  aiConnections: AiConnectionRecord[];
  categoryList: CategoryMeta[];
}

export function AIConnectionsSection({
  aiConnections,
  categoryList,
}: AIConnectionsSectionProps) {
  // Defense-in-depth: display only published AI-discovered similarities
  const published = aiConnections.filter(
    (conn) => conn.reviewStatus === "published"
  );

  if (published.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="ai-parallels-heading"
      className="border-t-2 border-[#121110] bg-[#F3EDE2]"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
        <div id="ai-parallels-heading">
          <SectionHeader
            folio="AI"
            eyebrow="AI-Discovered Parallels"
            title={
              <>
                Thematic <em className="text-[#BA2B13]">parallels</em>
              </>
            }
            description="Automated cross-media similarities surfaced from shared themes, atmosphere, and narrative structure — never official or canonical links."
          />
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#121110]/40 pb-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="border border-[#BA2B13] bg-[#FAF7F0] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#BA2B13]">
              AI-Generated Similarity
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#544F46]">
              Not official or canonical
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#656057] tabular-index">
            {published.length} {published.length === 1 ? "Parallel" : "Parallels"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {published.map((conn) => {
            const sim = getAiSimilarityLabel(conn.similarityType);
            const band = getConfidenceBand(conn.confidenceScore);
            const signals = extractEvidenceSignals(conn.evidenceSignals);
            const category = getCategoryPresentation(
              conn.work.category,
              categoryList
            );

            const bandClass =
              band.tier === "high"
                ? "bg-[#121110] text-[#D6E23B]"
                : band.tier === "strong"
                  ? "border border-[#121110] bg-[#F3EDE2] text-[#121110]"
                  : "border border-[#121110]/30 bg-[#FAF7F0] text-[#544F46]";

            return (
              <article
                key={conn.id}
                className="group flex h-full flex-col justify-between border border-dashed border-[#121110]/50 bg-[#FAF7F0] p-5 transition hover:border-solid hover:border-[#121110]"
              >
                <div>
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
                        <span className="bg-[#121110] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#FAF7F0]">
                          AI-Generated Similarity
                        </span>
                        <span className="inline-flex items-center gap-1.5 border border-[#BA2B13] bg-[#FAF7F0] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#BA2B13]">
                          <span>{sim.badgeCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{sim.label}</span>
                        </span>
                      </div>

                      <div className="mb-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                        <span className={`font-semibold ${category.accentClass}`}>
                          {category.label}
                        </span>
                        {conn.work.year > 0 ? (
                          <span className="text-[#656057] tabular-index">
                            {conn.work.year}
                          </span>
                        ) : null}
                      </div>

                      <Link
                        href={`/media/${conn.work.slug}`}
                        className="block transition-colors hover:text-[#153EE8]"
                      >
                        <h3 className="font-display text-2xl leading-[1.02] tracking-[-0.015em] text-[#121110] group-hover:text-[#153EE8] sm:text-3xl">
                          {conn.work.title}
                        </h3>
                      </Link>

                      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46]">
                        {conn.work.creator}
                        <span className="mx-1.5 text-[#121110]/30">/</span>
                        <span className="tabular-index">
                          {conn.work.artwork.editionCode}
                        </span>
                      </p>

                      <p className="mt-3 text-sm leading-relaxed text-[#3D3A34]">
                        {conn.explanation}
                      </p>
                    </div>
                  </div>

                  {signals.length > 0 ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#121110]/15 pt-3">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-[#656057]">
                        Signals
                      </span>
                      {signals.map((signal) => (
                        <span
                          key={signal}
                          className="border border-[#121110]/25 bg-[#F3EDE2] px-2 py-0.5 font-mono text-[10px] text-[#3D3A34]"
                        >
                          {signal}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#121110]/15 pt-3 font-mono text-[10px] uppercase tracking-[0.12em]">
                  <span
                    className={`px-2 py-0.5 font-semibold ${bandClass}`}
                  >
                    Confidence · {band.label}
                  </span>
                  <span className="text-[#656057]">
                    AI-generated · Not canonical
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
