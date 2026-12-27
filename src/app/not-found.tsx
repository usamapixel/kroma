import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10 lg:py-28">
      <div className="mx-auto max-w-2xl border-[1.5px] border-[#121110] bg-[#FAF7F0] p-8 sm:p-12">
        <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em]">
          <span className="bg-[#BA2B13] px-2 py-0.5 font-bold text-[#FAF7F0]">
            404
          </span>
          <span className="text-[#6F6A60]">{"//"} Missing Folio</span>
        </div>

        <h1 className="font-display text-4xl leading-[0.98] text-[#121110] sm:text-5xl">
          Entry not found in this archive
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[#544F46]">
          The requested work or page does not exist in the currently indexed
          catalog. Explore the archive holdings or return to the cover edition.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/explore"
            className="group inline-flex items-center gap-2 border border-[#153EE8] bg-[#153EE8] px-5 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-[#FAF7F0] transition hover:bg-[#0F2EB3]"
          >
            Open Digital Archive
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center border border-[#121110] px-5 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-[#121110] transition hover:bg-[#121110] hover:text-[#FAF7F0]"
          >
            Return to Cover
          </Link>
        </div>
      </div>
    </div>
  );
}
