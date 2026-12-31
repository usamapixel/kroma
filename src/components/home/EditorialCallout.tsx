import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface EditorialCalloutProps {
  totalWorksCount?: number;
}

export function EditorialCallout({ totalWorksCount }: EditorialCalloutProps) {
  const hasCount = typeof totalWorksCount === "number" && totalWorksCount > 0;
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-20 pb-8 sm:px-6 lg:px-10 lg:pt-28">
      <div className="diagonal-hatch mb-10 h-3 w-full" aria-hidden="true" />

      <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="mb-4 flex items-center gap-3">
            <span className="bg-[#D6E23B] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#121110]">
              04 {"//"} Enter Archive
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6F6A60]">
              Editorial · Contact Sheet · Index
            </span>
          </div>
          <h2 className="font-display text-5xl leading-[0.94] tracking-[-0.025em] text-[#121110] sm:text-6xl lg:text-[74px]">
            {hasCount
              ? `Browse all ${totalWorksCount.toLocaleString("en-US")} works through `
              : "Browse the archive through "}
            <em className="text-[#153EE8]">three</em> archival lenses
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
          <Link
            href="/explore"
            className="group inline-flex items-center gap-2 border border-[#153EE8] bg-[#153EE8] px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#FAF7F0] transition hover:bg-[#0F2EB3]"
          >
            Open Digital Archive
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/explore?category=saved"
            className="inline-flex items-center border-[1.5px] border-[#121110] px-5 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#121110] transition hover:bg-[#121110] hover:text-[#FAF7F0]"
          >
            Saved Dossier
          </Link>
        </div>
      </div>
    </section>
  );
}
