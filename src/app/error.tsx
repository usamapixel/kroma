"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10 lg:py-28">
      <div className="mx-auto max-w-2xl border-[1.5px] border-[#121110] bg-[#FAF7F0] p-8 sm:p-12">
        <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em]">
          <span className="bg-[#BA2B13] px-2 py-0.5 font-bold text-[#FAF7F0]">
            Archive Unavailable
          </span>
          {error.digest ? (
            <span className="text-[#6F6A60] tabular-index">
              Ref: {error.digest}
            </span>
          ) : null}
        </div>

        <h1 className="font-display text-4xl leading-[0.98] text-[#121110] sm:text-5xl">
          Unable to load archival records
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[#544F46]">
          KROMA encountered an error while retrieving data from the configured
          repository. No fallback data was substituted. You can retry the
          request or return to the cover page.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 border border-[#153EE8] bg-[#153EE8] px-5 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-[#FAF7F0] transition hover:bg-[#0F2EB3]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </button>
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
