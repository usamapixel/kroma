import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface SectionHeaderProps {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  href?: string;
  linkLabel?: string;
  folio?: string;
  inverted?: boolean;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  href,
  linkLabel = "Open Index",
  folio,
  inverted = false,
}: SectionHeaderProps) {
  const ruleColor = inverted ? "border-[#FAF7F0]/25" : "border-[#121110]";
  const inkColor = inverted ? "text-[#FAF7F0]" : "text-[#121110]";
  const mutedColor = inverted ? "text-[#DDD6C8]" : "text-[#544F46]";
  const accentColor = inverted ? "text-[#D6E23B]" : "text-[#BA2B13]";

  return (
    <div className={`mb-10 border-t-2 ${ruleColor} pt-5 sm:mb-14`}>
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            {folio ? (
              <span
                className={`font-avant text-2xl font-extrabold leading-none tracking-tight sm:text-3xl ${accentColor}`}
              >
                {folio}
              </span>
            ) : null}
            <span
              className={`font-mono text-[10px] uppercase tracking-[0.26em] ${
                inverted ? "text-[#FAF7F0]/75" : "text-[#6F6A60]"
              }`}
            >
              {"//"} {eyebrow}
            </span>
          </div>

          <h2
            className={`font-display text-[44px] leading-[0.92] tracking-[-0.025em] sm:text-6xl lg:text-[68px] ${inkColor}`}
          >
            {title}
          </h2>
        </div>

        <div className="flex flex-col items-start gap-4 lg:col-span-4 lg:items-end lg:text-right">
          {description ? (
            <p className={`max-w-sm text-sm leading-relaxed ${mutedColor}`}>
              {description}
            </p>
          ) : null}
          {href ? (
            <Link
              href={href}
              className={`group inline-flex items-center gap-1.5 border px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.18em] transition ${
                inverted
                  ? "border-[#FAF7F0]/40 text-[#FAF7F0] hover:border-[#D6E23B] hover:bg-[#D6E23B] hover:text-[#121110]"
                  : "border-[#121110] bg-[#FAF7F0] text-[#121110] hover:border-[#153EE8] hover:bg-[#153EE8] hover:text-[#FAF7F0]"
              }`}
            >
              {linkLabel}
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
