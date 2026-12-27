import type { ReactNode } from "react";

type BadgeVariant =
  | "paper"
  | "cobalt"
  | "vermilion"
  | "chartreuse"
  | "ink"
  | "outline"
  | "custom";

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  paper: "bg-[#FAF7F0] text-[#121110] border-[#121110]/30",
  cobalt: "bg-[#153EE8] text-[#FAF7F0] border-[#153EE8]",
  vermilion: "bg-[#BA2B13] text-[#FAF7F0] border-[#BA2B13]",
  chartreuse: "bg-[#D6E23B] text-[#121110] border-[#121110]",
  ink: "bg-[#121110] text-[#F3EDE2] border-[#121110]",
  outline: "bg-transparent text-[#3D3A34] border-[#121110]/25",
  custom: "",
};

export function Badge({ children, variant = "paper", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
