"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, Menu, Search, X } from "lucide-react";
import type { CategoryMeta } from "@/types/media";
import { useSavedMedia } from "@/hooks/useSavedMedia";

const NAV_LINKS = [
  { label: "Cover", href: "/" },
  { label: "Archive", href: "/explore" },
  { label: "Anime", href: "/explore?category=anime" },
  { label: "Cinema", href: "/explore?category=movies" },
  { label: "Games", href: "/explore?category=video-games" },
  { label: "Books", href: "/explore?category=books" },
  { label: "Sound", href: "/explore?category=music" },
];

interface NavbarProps {
  categories: CategoryMeta[];
  catalogSlugs?: string[];
}

export function Navbar({ categories, catalogSlugs }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { savedSlugs } = useSavedMedia();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const catalogSlugSet = useMemo(
    () => (catalogSlugs ? new Set(catalogSlugs) : null),
    [catalogSlugs]
  );
  const matchedSavedCount = useMemo(
    () =>
      catalogSlugSet
        ? savedSlugs.filter((slug) => catalogSlugSet.has(slug)).length
        : savedSlugs.length,
    [savedSlugs, catalogSlugSet]
  );

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    setMobileOpen(false);
    if (trimmed) {
      router.push(`/explore?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/explore");
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b-2 border-[#121110] bg-[#F3EDE2]">
      {/* Avant-garde top publication ticker */}
      <div className="border-b border-[#121110]/20 bg-[#121110] text-[#F3EDE2]">
        <div className="mx-auto flex h-11 max-w-[1440px] items-center justify-between gap-2 px-4 font-mono text-[10px] uppercase tracking-[0.18em] sm:px-6 lg:h-7 lg:px-10">
          <div className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
            <span className="shrink-0 bg-[#D6E23B] px-1.5 py-0.5 text-[9px] font-bold tracking-[0.16em] text-[#121110]">
              ISSUE № 04
            </span>
            <span className="hidden sm:inline">
              Experimental Cross-Media Journal & Atlas
            </span>
            <span className="truncate text-[#F3EDE2]/55 sm:hidden">Atlas</span>
          </div>

          <Link
            href="/explore?category=saved"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap transition hover:text-[#D6E23B] lg:min-h-0"
          >
            <Bookmark
              className={`h-2.5 w-2.5 ${
                matchedSavedCount > 0 ? "fill-[#BA2B13] text-[#BA2B13]" : ""
              }`}
            />
            <span className="tabular-index sm:hidden">Saved [{matchedSavedCount}]</span>
            <span className="hidden tabular-index sm:inline">
              Saved Dossier [{matchedSavedCount}]
            </span>
          </Link>
        </div>
      </div>

      {/* Main masthead bar */}
      <div className="mx-auto flex h-[62px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Bold avant-garde wordmark */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center border-[1.5px] border-[#121110] bg-[#153EE8] transition-colors duration-200 group-hover:bg-[#BA2B13]"
          >
            <span className="h-2 w-2 rounded-full bg-[#D6E23B]" />
          </span>
          <span className="font-avant text-[22px] font-extrabold leading-none tracking-[-0.04em] text-[#121110]">
            KROMA<span className="sr-only"> Home</span>
          </span>
          <span
            aria-hidden="true"
            className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-[#6F6A60] xl:inline"
          >
            / ATL.26
          </span>
        </Link>

        {/* Slash-separated desktop navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link, idx) => {
            const isExactActive =
              (link.href === "/" && pathname === "/") ||
              (link.href === "/explore" && pathname === "/explore");
            return (
              <div key={link.href} className="flex items-center">
                {idx > 0 ? (
                  <span
                    aria-hidden="true"
                    className="mx-2 font-mono text-[10px] text-[#121110]/25"
                  >
                    /
                  </span>
                ) : null}
                <Link
                  href={link.href}
                  className={`relative px-1.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
                    isExactActive
                      ? "bg-[#153EE8] font-semibold text-[#FAF7F0]"
                      : "text-[#3D3A34] hover:text-[#153EE8]"
                  }`}
                >
                  {link.label}
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Search + mobile toggle */}
        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="relative hidden sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-y-1/2 text-[#6F6A60]" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search archive..."
              aria-label="Search media"
              className="h-8 w-40 border-b-[1.5px] border-[#121110] bg-transparent pr-2 pl-5 font-mono text-[11px] text-[#121110] placeholder-[#6F6A60] transition-all focus:w-52 focus:border-[#153EE8] focus:outline-none md:w-44"
            />
          </form>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-11 w-11 items-center justify-center border-[1.5px] border-[#121110] bg-[#FAF7F0] text-[#121110] transition hover:bg-[#121110] hover:text-[#F3EDE2] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile full-paper drawer */}
      {mobileOpen ? (
        <div className="border-t-2 border-[#121110] bg-[#F3EDE2] px-4 pt-5 pb-8 lg:hidden">
          <form onSubmit={handleSearch} className="relative mb-6 sm:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-[#6F6A60]" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search titles, creators, moods..."
              aria-label="Search media"
              className="h-10 w-full border-b-2 border-[#121110] bg-transparent pr-3 pl-6 text-sm text-[#121110] placeholder-[#6F6A60] focus:border-[#153EE8] focus:outline-none"
            />
          </form>

          <div className="mb-6 flex flex-col divide-y divide-[#121110]/20 border-y border-[#121110]/30">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="py-3 font-display text-3xl text-[#121110] hover:text-[#153EE8]"
            >
              01 · Cover Issue
            </Link>
            <Link
              href="/explore"
              onClick={() => setMobileOpen(false)}
              className="py-3 font-display text-3xl text-[#153EE8]"
            >
              02 · Digital Archive
            </Link>
            <Link
              href="/explore?category=saved"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between py-3 font-display text-3xl text-[#BA2B13]"
            >
              <span>03 · Saved Dossier</span>
              <span className="font-mono text-xs tabular-index">[{matchedSavedCount}]</span>
            </Link>
          </div>

          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.24em] text-[#6F6A60]">
            Index by Medium
          </p>
          <div className="grid grid-cols-2 gap-2">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/explore?category=${category.id}`}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between border border-[#121110]/25 bg-[#FAF7F0] px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#121110] hover:border-[#153EE8] hover:text-[#153EE8]"
              >
                <span>{category.pluralLabel}</span>
                <span className="text-[9px] text-[#6F6A60]">{category.shortLabel}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
