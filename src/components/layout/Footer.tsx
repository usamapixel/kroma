import Link from "next/link";
import type { CategoryMeta } from "@/types/media";

interface FooterProps {
  categories: CategoryMeta[];
}

export function Footer({ categories }: FooterProps) {
  return (
    <footer className="mt-20 border-t-2 border-[#121110] bg-[#121110] text-[#F3EDE2]">
      <div className="mx-auto max-w-[1440px] px-4 pt-14 pb-10 sm:px-6 lg:px-10 lg:pt-20">
        {/* Top grid */}
        <div className="grid gap-12 border-b border-[#F3EDE2]/20 pb-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="mb-5 flex items-center gap-3">
              <span className="bg-[#D6E23B] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#121110]">
                Colophon
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F3EDE2]/60">
                Issue № 04 · 2026
              </span>
            </div>
            <p className="max-w-sm text-sm leading-[1.7] text-[#DDD6C8]">
              KROMA is an independent experimental art publication and digital
              archive mapping echoes across anime, manga, cinema, television,
              video games, literature, and recorded sound.
            </p>
            <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-[#F3EDE2]/60">
              Posters, covers &amp; key visuals remain © their respective rightsholders; used for editorial catalog identification via TMDB, AniList, Open Library, Cover Art Archive, Steam &amp; PlayStation Store.
            </p>
          </div>

          <div className="md:col-span-4">
            <h2 className="mb-4 font-mono text-[10px] uppercase tracking-[0.24em] text-[#D6E23B]">
              {"//"} Mediums
            </h2>
            {categories.length > 0 ? (
              <ul className="grid grid-cols-2 gap-y-2.5 text-sm text-[#DDD6C8]">
                {categories.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={`/explore?category=${category.id}`}
                      className="inline-flex items-baseline gap-2 transition hover:text-[#D6E23B]"
                    >
                      <span className="font-mono text-[9px] text-[#F3EDE2]/60">
                        {category.shortLabel}
                      </span>
                      <span>{category.pluralLabel}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm leading-[1.7] text-[#DDD6C8]/65">
                Catalog mediums are initializing and will appear here once
                active categories are published.
              </p>
            )}
          </div>

          <div className="md:col-span-3">
            <h2 className="mb-4 font-mono text-[10px] uppercase tracking-[0.24em] text-[#D6E23B]">
              {"//"} Navigation
            </h2>
            <ul className="space-y-2.5 text-sm text-[#DDD6C8]">
              <li>
                <Link href="/" className="transition hover:text-[#D6E23B]">
                  Cover Edition
                </Link>
              </li>
              <li>
                <Link href="/explore" className="transition hover:text-[#D6E23B]">
                  Digital Archive Index
                </Link>
              </li>
              <li>
                <Link
                  href="/explore?category=saved"
                  className="transition hover:text-[#FF856D]"
                >
                  Saved Dossier
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Monumental bleeding wordmark */}
        <div className="overflow-hidden pt-8 pb-4">
          <p
            aria-hidden="true"
            className="font-avant text-[13vw] font-extrabold leading-[0.82] tracking-[-0.06em] text-[#F3EDE2] select-none sm:text-[13.2vw] lg:text-[176px]"
          >
            KROMA<span className="text-[#153EE8]">.</span>
          </p>
        </div>

        <div className="flex flex-col items-start justify-between gap-2 border-t border-[#F3EDE2]/15 pt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#F3EDE2]/55 sm:flex-row sm:items-center">
          <p>© 2026 KROMA Cultural Atlas — Experimental Digital Edition</p>
          <p>Next.js · React · TypeScript · Tailwind</p>
        </div>
      </div>
    </footer>
  );
}
