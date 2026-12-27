import { Suspense } from "react";
import { CategoryBento } from "@/components/home/CategoryBento";
import { CrossMediaCollections } from "@/components/home/CrossMediaCollections";
import { EditorialCallout } from "@/components/home/EditorialCallout";
import { HeroShowcase } from "@/components/home/HeroShowcase";
import { TrendingSection } from "@/components/home/TrendingSection";
import { getCachedCategories, getMediaRepository } from "@/lib/repositories";

function HomeFallback() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
      <div className="h-12 w-2/3 animate-pulse bg-[#E7DFD0]" />
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="h-96 animate-pulse border border-[#121110]/15 bg-[#E7DFD0] lg:col-span-5" />
        <div className="aspect-[16/10] animate-pulse border border-[#121110]/15 bg-[#E7DFD0] lg:col-span-7" />
      </div>
    </div>
  );
}

async function HomeContent() {
  const repo = getMediaRepository();
  const [
    featured,
    trending,
    categories,
    categoryCounts,
    categorySamples,
    collections,
    totalWorksCount,
  ] = await Promise.all([
    repo.getFeaturedWorks(),
    repo.getTrendingWorks(),
    getCachedCategories(),
    repo.getCategoryCounts(),
    repo.getCategorySamples(),
    repo.getCollections(),
    repo.getTotalWorksCount(),
  ]);

  if (totalWorksCount === 0 && featured.length === 0 && categories.length === 0) {
    return (
      <>
        <section className="mx-auto max-w-[1440px] border-b-2 border-[#121110] px-4 py-20 sm:px-6 lg:px-10 lg:py-28">
          <div className="border-[1.5px] border-dashed border-[#121110]/40 bg-[#FAF7F0] px-6 py-20 text-center sm:px-12">
            <span className="inline-block bg-[#D6E23B] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#121110]">
              0 Works Indexed
            </span>
            <h1 className="mt-5 font-display text-5xl leading-[0.95] text-[#121110] sm:text-6xl">
              Archive initializing
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#544F46]">
              The connected database contains no published works yet. Once the
              initial catalog is seeded, featured covers, mediums, and exhibition
              rooms will appear here automatically.
            </p>
          </div>
        </section>
        <EditorialCallout totalWorksCount={0} />
      </>
    );
  }

  return (
    <>
      <HeroShowcase items={featured} totalWorksCount={totalWorksCount} />
      <CategoryBento
        categories={categories}
        categoryCounts={categoryCounts}
        categorySamples={categorySamples}
      />
      <TrendingSection items={trending} categories={categories} />
      <CrossMediaCollections collections={collections} />
      <EditorialCallout totalWorksCount={totalWorksCount} />
    </>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeFallback />}>
      <HomeContent />
    </Suspense>
  );
}
