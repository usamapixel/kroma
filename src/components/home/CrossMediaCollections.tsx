import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ResolvedCollection } from "@/types/media";
import { MediaArtwork } from "@/components/media/MediaArtwork";

interface RoomTheme {
  roomLabel: string;
  bgClass: string;
  textClass: string;
  mutedClass: string;
  ruleClass: string;
  stampClass: string;
  threadHex: string;
  matClass: string;
  reverse?: boolean;
}

const ROOM_THEMES: RoomTheme[] = [
  {
    roomLabel: "ROOM I",
    bgClass: "bg-[#E7DFD0] border-t-2 border-[#121110]",
    textClass: "text-[#121110]",
    mutedClass: "text-[#3D3A34]",
    ruleClass: "border-[#121110]/25",
    stampClass: "bg-[#BA2B13] text-[#FAF7F0]",
    threadHex: "#BA2B13",
    matClass: "bg-[#FAF7F0] border border-[#121110]/25",
    reverse: false,
  },
  {
    roomLabel: "ROOM II",
    bgClass: "bg-[#153EE8]",
    textClass: "text-[#FAF7F0]",
    mutedClass: "text-[#E1E7FF]",
    ruleClass: "border-[#FAF7F0]/25",
    stampClass: "bg-[#D6E23B] text-[#121110]",
    threadHex: "#D6E23B",
    matClass: "bg-[#FAF7F0] border border-[#121110]",
    reverse: true,
  },
  {
    roomLabel: "ROOM III",
    bgClass: "bg-[#121110] border-b-2 border-[#121110]",
    textClass: "text-[#F3EDE2]",
    mutedClass: "text-[#D4CEC2]",
    ruleClass: "border-[#F3EDE2]/20",
    stampClass: "bg-[#BA2B13] text-[#FAF7F0]",
    threadHex: "#BA2B13",
    matClass: "bg-[#F3EDE2] border border-[#F3EDE2]/20",
    reverse: false,
  },
];

interface CrossMediaCollectionsProps {
  collections: ResolvedCollection[];
}

export function CrossMediaCollections({ collections }: CrossMediaCollectionsProps) {
  return (
    <section id="exhibitions" className="mt-12">
      <h2 className="sr-only">Permanent Exhibition Rooms</h2>
      {/* Exhibition intro band */}
      <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-6 lg:px-10">
        <div className="border-t-2 border-[#121110] pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <span className="font-avant text-3xl font-extrabold text-[#153EE8]">
                03
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#6F6A60]">
                {"//"} Permanent Exhibition Rooms
              </span>
            </div>
            <p className="font-display text-2xl italic text-[#3D3A34]">
              Three rooms connecting film, anime, literature, games & sound
            </p>
          </div>
        </div>
      </div>

      {/* Alternating full-width gallery walls */}
      {collections.map((collection, idx) => {
        const theme = ROOM_THEMES[idx % ROOM_THEMES.length];
        const items = collection.items;

        return (
          <div key={collection.id} className={theme.bgClass}>
            <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-20 lg:px-10 lg:py-28">
              <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
                {/* Curatorial wall text */}
                <div
                  className={`lg:col-span-4 ${
                    theme.reverse ? "lg:order-2" : "lg:order-1"
                  }`}
                >
                  <div className="mb-5 flex items-center gap-3">
                    <span
                      className={`px-2.5 py-1 font-avant text-[11px] font-extrabold tracking-[0.14em] ${theme.stampClass}`}
                    >
                      {theme.roomLabel}
                    </span>
                    <span
                      className={`font-mono text-[10px] uppercase tracking-[0.18em] ${theme.mutedClass}`}
                    >
                      {collection.subtitle}
                    </span>
                  </div>

                  <h3
                    className={`font-display text-5xl leading-[0.94] tracking-[-0.025em] sm:text-6xl ${theme.textClass}`}
                  >
                    {collection.title}
                  </h3>

                  <p className={`mt-5 text-sm leading-[1.7] ${theme.mutedClass}`}>
                    {collection.description}
                  </p>

                  {/* Curated works linked list */}
                  <ul className={`mt-7 divide-y border-y ${theme.ruleClass}`}>
                    {items.map((item, itemIdx) => (
                      <li key={item.slug}>
                        <Link
                          href={`/media/${item.slug}`}
                          className={`group flex items-center justify-between gap-3 py-3 text-xs transition ${theme.textClass}`}
                        >
                          <span className="flex min-w-0 items-baseline gap-2.5">
                            <span
                              className={`font-mono text-[10px] tabular-index ${theme.mutedClass}`}
                            >
                              0{itemIdx + 1}
                            </span>
                            <span className="truncate font-display text-xl leading-none transition group-hover:underline">
                              {item.title}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 font-mono text-[9px] uppercase tracking-[0.16em] ${theme.mutedClass}`}
                          >
                            {item.artwork.editionCode.split(" · ")[0]}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <p className={`mt-5 text-xs italic leading-relaxed ${theme.mutedClass}`}>
                    “{collection.curatorNote}”
                  </p>

                  <Link
                    href="/explore"
                    className={`mt-6 inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition lg:min-h-0 ${theme.textClass} hover:opacity-80`}
                  >
                    <span className={`inline-flex items-center gap-1.5 border-b pb-1 ${theme.ruleClass}`}>
                      Explore connected works
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </div>

                {/* Staggered gallery wall collage with SVG thread lines */}
                <div
                  className={`relative lg:col-span-8 ${
                    theme.reverse ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  {/* Decorative thread line behind matted prints on desktop */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 800 500"
                    className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-55 lg:block"
                    fill="none"
                  >
                    <path
                      d="M120 130 L340 240 L520 140 L690 300"
                      stroke={theme.threadHex}
                      strokeWidth="1.5"
                      strokeDasharray="4 6"
                    />
                  </svg>

                  <div className="relative z-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4 lg:items-start">
                    {items.map((item, i) => {
                      const offsetClass =
                        i === 0
                          ? "lg:mt-0"
                          : i === 1
                            ? "lg:mt-16"
                            : i === 2
                              ? "lg:mt-4"
                              : "lg:mt-24";
                      return (
                        <Link
                          key={item.slug}
                          href={`/media/${item.slug}`}
                          className={`group block p-2.5 transition duration-300 hover:-translate-y-1.5 ${theme.matClass} ${offsetClass}`}
                        >
                          <MediaArtwork
                            item={item}
                            aspect="poster"
                            sizes="(max-width: 1024px) 50vw, 18vw"
                          />
                          <div className="mt-2.5 text-[#121110]">
                            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#6F6A60]">
                              {item.artwork.editionCode}
                            </p>
                            <p className="mt-0.5 truncate font-display text-lg leading-tight group-hover:text-[#153EE8]">
                              {item.title}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
