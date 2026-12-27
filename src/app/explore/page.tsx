import { Suspense } from "react";
import type { Metadata } from "next";
import { ExploreClient } from "@/components/explore/ExploreClient";
import { computeCategoryCounts } from "@/lib/media-utils";
import { getCachedCategories, getMediaRepository } from "@/lib/repositories";

export const metadata: Metadata = {
  title: "Archive — KROMA Cultural Atlas",
  description:
    "Browse and filter anime, manga, movies, TV series, video games, books, and music in the KROMA editorial archive.",
};

function ExploreFallback() {
  return (
    <div className="mx-auto max-w-[1380px] px-4 py-16 sm:px-6 lg:px-10">
      <div className="h-3 w-40 animate-pulse bg-[#EAE3D5]" />
      <div className="mt-4 h-14 w-1/2 animate-pulse bg-[#EAE3D5]" />
      <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="space-y-3">
            <div className="aspect-[4/5] animate-pulse border border-[#161513]/15 bg-[#EAE3D5]" />
            <div className="h-4 w-2/3 animate-pulse bg-[#EAE3D5]" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function ExploreContent() {
  const repo = getMediaRepository();
  const [works, categories] = await Promise.all([
    repo.getAllWorks(),
    getCachedCategories(),
  ]);
  const categoryCounts = computeCategoryCounts(works);

  return (
    <ExploreClient
      works={works}
      categories={categories}
      categoryCounts={categoryCounts}
    />
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreFallback />}>
      <ExploreContent />
    </Suspense>
  );
}
