import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCategoryPresentation } from "@/lib/category-registry";
import { isSafeHttpUrl } from "@/lib/connection-labels";
import {
  getCachedCategories,
  getCachedWorkDetailBySlug,
  getCachedWorkPageData,
  getMediaRepository,
} from "@/lib/repositories";
import { Badge } from "@/components/ui/Badge";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { AIConnectionsSection } from "@/components/media/AIConnectionsSection";
import { AudioPreviewPlayer } from "@/components/kroma/AudioPreviewPlayer";
import { DossierEntityLedger } from "@/components/media/DossierEntityLedger";
import { MediaArtwork } from "@/components/media/MediaArtwork";
import { MediaCard } from "@/components/media/MediaCard";
import { SaveButton } from "@/components/media/SaveButton";
import { VerifiedConnectionsSection } from "@/components/media/VerifiedConnectionsSection";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const PLACEHOLDER_SLUG = "__placeholder__";

const MAX_PRERENDERED_SLUGS = 8;

export async function generateStaticParams() {
  const slugs = await getMediaRepository().getPublishedSlugs(MAX_PRERENDERED_SLUGS);
  if (slugs.length === 0) {
    // Next.js 16 Cache Components requires at least one param object
    return [{ slug: PLACEHOLDER_SLUG }];
  }
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (slug === PLACEHOLDER_SLUG) {
    return { title: "Not Found — KROMA" };
  }
  const detail = await getCachedWorkDetailBySlug(slug);
  if (!detail) return { title: "Not Found — KROMA" };
  const { item } = detail;
  return {
    title: `${item.title} — KROMA Dossier`,
    description:
      item.tagline || item.synopsis || `${item.title} — KROMA editorial dossier.`,
  };
}

function MediaDetailFallback() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10">
      <div className="h-4 w-44 animate-pulse bg-[#E7DFD0]" />
      <div className="mt-8 h-20 w-4/5 animate-pulse bg-[#E7DFD0]" />
      <div className="mt-10 grid items-start gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="aspect-[2/3] animate-pulse border border-[#121110]/20 bg-[#E7DFD0]" />
        </div>
        <div className="space-y-4 lg:col-span-7">
          <div className="h-8 w-3/4 animate-pulse bg-[#E7DFD0]" />
          <div className="h-32 w-full animate-pulse bg-[#E7DFD0]" />
        </div>
      </div>
    </div>
  );
}

async function MediaDetailContent({ params }: PageProps) {
  const { slug } = await params;
  if (slug === PLACEHOLDER_SLUG) {
    notFound();
  }

  const [pageData, categoryList] = await Promise.all([
    getCachedWorkPageData(slug),
    getCachedCategories(),
  ]);

  if (!pageData) {
    notFound();
  }

  const { detail, sharedEntityWorks, relatedCandidates } = pageData;
  const {
    item,
    artwork: detailArtwork,
    verifiedConnections,
    aiConnections,
  } = detail;
  const artwork = detailArtwork ?? item.primaryArtwork ?? null;
  const officialLineageSlugs = new Set<string>([
    item.slug,
    ...verifiedConnections.map((conn) => conn.work.slug),
    ...sharedEntityWorks.map((entry) => entry.work.slug),
  ]);
  const seenAiSlugs = new Set<string>();
  const visibleAiConnections = aiConnections.filter((conn) => {
    if (conn.reviewStatus !== "published") return false;
    const targetSlug = conn.work.slug;
    if (officialLineageSlugs.has(targetSlug) || seenAiSlugs.has(targetSlug)) {
      return false;
    }
    seenAiSlugs.add(targetSlug);
    return true;
  });
  const related = relatedCandidates
    .filter(
      (candidate) =>
        !officialLineageSlugs.has(candidate.slug) &&
        !seenAiSlugs.has(candidate.slug)
    )
    .slice(0, 4);
  const category = getCategoryPresentation(item.category, categoryList);
  const hasRating = item.rating > 0;
  const hasYear = item.year > 0;
  const durationText = item.durationOrLength.trim();
  const headerMeta = [hasYear ? String(item.year) : null, durationText || null]
    .filter(Boolean)
    .join(" // ");
  const taglineText = item.tagline.trim();
  const editorialNoteText = item.editorialNote.trim();

  return (
    <div>
      {/* Top dossier file strip */}
      <div className="border-b border-[#121110]/25 bg-[#E7DFD0]/75">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 font-mono text-[10px] uppercase tracking-[0.2em] sm:px-6 lg:px-10">
          <Link
            href={`/explore?category=${item.category}`}
            className="inline-flex items-center gap-2 text-[#121110] transition hover:text-[#153EE8]"
          >
            <ArrowLeft className="h-3 w-3" />
            Archive / {category.pluralLabel}
          </Link>
          <div className="flex items-center gap-3 tabular-index">
            <span className="bg-[#D6E23B] px-2 py-0.5 text-[9px] font-bold text-[#121110]">
              DOSSIER № {item.artwork.editionCode}
            </span>
            <span className="hidden text-[#544F46] sm:inline">{item.status}</span>
          </div>
        </div>
      </div>

      {/* Monumental full-width Title Banner */}
      <section className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pt-16">
        <div className="grid items-end gap-8 border-b-2 border-[#121110] pb-8 lg:grid-cols-12">
          <div className="lg:col-span-9">
            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              <Badge variant="custom" className={category.badgeClass}>
                {category.label}
              </Badge>
              <Badge variant="outline">{item.status}</Badge>
              {headerMeta ? (
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6F6A60] tabular-index">
                  {headerMeta}
                </span>
              ) : null}
            </div>

            <h1 className="font-display text-[52px] leading-[0.9] tracking-[-0.03em] text-[#121110] sm:text-7xl lg:text-[90px]">
              {item.title}
            </h1>

            {item.originalTitle ? (
              <p className="mt-3 text-base tracking-[0.2em] text-[#6F6A60]">
                {item.originalTitle}
              </p>
            ) : null}
          </div>

          {/* Stark boxed score readout */}
          <div className="lg:col-span-3 lg:justify-self-end">
            <div className="inline-flex min-w-[168px] flex-col border-[1.5px] border-[#121110] bg-[#FAF7F0] p-4">
              <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.2em] text-[#6F6A60]">
                <span>Archive Score</span>
                <span className="h-2 w-2 rounded-full bg-[#BA2B13]" />
              </div>
              {hasRating ? (
                <p className="mt-2 font-avant text-5xl font-extrabold leading-none tracking-tight text-[#121110] tabular-index">
                  {item.rating.toFixed(1)}
                  <span className="ml-1 font-mono text-xs font-normal text-[#6F6A60]">
                    /10
                  </span>
                </p>
              ) : (
                <p className="mt-2 font-avant text-4xl font-extrabold leading-none tracking-tight text-[#121110]">
                  NR
                  <span className="ml-1.5 font-mono text-[10px] font-normal uppercase tracking-[0.14em] text-[#6F6A60]">
                    Unrated
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric bound dossier body */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left sticky plate specimen */}
          <div className="lg:col-span-5">
            <div className="relative lg:sticky lg:top-28">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="hidden shrink-0 select-none pt-1 font-mono text-[9px] uppercase tracking-[0.28em] text-[#6F6A60] sm:block"
                  style={{ writingMode: "vertical-rl" }}
                >
                  Plate Specimen · {item.artwork.editionCode}
                </span>
                <div className="min-w-0 flex-1">
                  <MediaArtwork
                    item={item}
                    artwork={artwork}
                    aspect="auto"
                    showMeta={true}
                    preload={true}
                    sizes="(max-width: 1024px) 100vw, 42vw"
                  />
                  {artwork ? (
                    <div className="mt-2 space-y-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#6F6A60]">
                      <p>
                        Archival source:{" "}
                        {isSafeHttpUrl(artwork.sourceUrl) ? (
                          <a
                            href={artwork.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="border-b border-[#121110]/30 text-[#121110] transition hover:border-[#153EE8] hover:text-[#153EE8]"
                          >
                            {artwork.credit}
                          </a>
                        ) : (
                          artwork.credit
                        )}
                      </p>
                      <p>© respective rightsholders · editorial identification</p>
                    </div>
                  ) : null}

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <SaveButton slug={item.slug} title={item.title} variant="pill" />
                    <Link
                      href="/explore"
                      className="inline-flex items-center border border-[#121110]/30 px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-[#121110] transition hover:border-[#121110] hover:bg-[#121110] hover:text-[#FAF7F0]"
                    >
                      All Entries
                    </Link>
                    {item.rssFeedUrl ? (
                      <a
                        href={item.rssFeedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center border border-[#121110]/30 px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-[#121110] transition hover:border-[#153EE8] hover:bg-[#153EE8] hover:text-[#FAF7F0]"
                      >
                        RSS Feed ↗
                      </a>
                    ) : null}
                  </div>
                  {item.audioPreviewUrl ? (
                    <div className="mt-5">
                      <AudioPreviewPlayer
                        src={item.audioPreviewUrl}
                        title={item.title}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Right editorial narrative */}
          <div className="lg:col-span-7">
            {/* Pull-quote anchored by giant vermilion glyph */}
            {taglineText ? (
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="font-display text-8xl leading-[0.6] text-[#BA2B13] select-none"
                >
                  “
                </span>
                <p className="font-display text-3xl italic leading-[1.15] text-[#121110] sm:text-4xl">
                  {taglineText}
                </p>
              </div>
            ) : null}

            <p
              className={`${taglineText ? "mt-8" : "mt-0"} max-w-2xl text-base leading-[1.8] text-[#2D2B26] sm:text-[17px]`}
            >
              {item.synopsis}
            </p>

            {/* Stark ruled specifications ledger */}
            <dl className="mt-12 grid grid-cols-2 border-y-2 border-[#121110] sm:grid-cols-3">
              <div className="border-r border-b border-[#121110]/20 py-5 pr-4 sm:border-b-0">
                <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6F6A60]">
                  {item.creatorRole}
                </dt>
                <dd className="mt-1.5 text-sm font-semibold text-[#121110]">
                  {item.creator}
                </dd>
              </div>
              <div className="border-b border-[#121110]/20 py-5 pl-4 sm:border-r sm:border-b-0 sm:pr-4">
                <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6F6A60]">
                  Release Year
                </dt>
                <dd className="mt-1.5 font-mono text-sm tabular-index text-[#121110]">
                  {hasYear ? item.year : "—"}
                </dd>
              </div>
              <div className="col-span-2 py-5 sm:col-span-1 sm:pl-4">
                <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6F6A60]">
                  Format / Length
                </dt>
                <dd className="mt-1.5 font-mono text-sm text-[#121110]">
                  {durationText || "—"}
                </dd>
              </div>
            </dl>

            {/* High-contrast Cobalt Critical Note */}
            {editorialNoteText ? (
              <div className="mt-10 border-[1.5px] border-[#121110] bg-[#153EE8] p-7 text-[#FAF7F0] sm:p-9">
                <div className="mb-3 flex items-center gap-3">
                  <span className="bg-[#D6E23B] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#121110]">
                    Critical Note
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#E1E7FF]">
                    KROMA Editorial Desk
                  </span>
                </div>
                <p className="font-display text-2xl leading-[1.26] text-[#FAF7F0] sm:text-3xl">
                  {editorialNoteText}
                </p>
              </div>
            ) : null}

            {/* Classifications & mood tags */}
            <div className="mt-10">
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6F6A60]">
                {"//"} Classifications & Orbit Tags
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {item.genres.map((genre) => (
                  <Link
                    key={genre}
                    href={`/explore?genre=${encodeURIComponent(genre)}`}
                    className="border border-[#121110] bg-[#FAF7F0] px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#121110] transition hover:border-[#153EE8] hover:bg-[#153EE8] hover:text-[#FAF7F0]"
                  >
                    {genre}
                  </Link>
                ))}
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="border border-[#121110]/20 px-2.5 py-1 font-mono text-[10px] tracking-wide text-[#544F46]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            <DossierEntityLedger
              primaryCreator={item.creator}
              creators={detail.creators}
              organizations={detail.organizations}
              franchises={detail.franchises}
              universes={detail.universes}
              characters={detail.characters}
              externalIdentifiers={detail.externalIdentifiers}
            />
          </div>
        </div>
      </section>

      {/* Verified Connections & Shared Lineage (hides gracefully when empty) */}
      <VerifiedConnectionsSection
        verifiedConnections={verifiedConnections}
        sharedEntityWorks={sharedEntityWorks}
        categoryList={categoryList}
        centerTitle={item.title}
        centerCategory={item.category}
      />

      {/* AI-Discovered Parallels (strictly separate, non-canonical; hides when empty) */}
      <AIConnectionsSection
        aiConnections={visibleAiConnections}
        categoryList={categoryList}
      />

      {/* Cross-Media Echoes exhibition section */}
      <section className="border-t-2 border-[#121110] bg-[#E7DFD0]/70">
        <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
          <SectionHeader
            folio="X"
            eyebrow="Cross-Media Echoes"
            title={
              <>
                Orbiting <em className="text-[#153EE8]">other mediums</em>
              </>
            }
            description="Four works outside this discipline resonating with the same atmosphere, structure, or emotional pulse."
            href="/explore"
            linkLabel="Open Archive"
          />

          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((rel) => (
              <MediaCard key={rel.slug} item={rel} variant="plate" />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function MediaDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<MediaDetailFallback />}>
      <MediaDetailContent params={params} />
    </Suspense>
  );
}
