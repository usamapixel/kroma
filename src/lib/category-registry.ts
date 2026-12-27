import { CATEGORY_MAP } from "@/data/categories";
import type { CategoryMeta } from "@/types/media";

function formatSlugAsLabel(slug: string): string {
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function deriveShortCode(slug: string): string {
  const clean = slug.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return (clean.slice(0, 3) || "MED").padEnd(3, "X");
}

/**
 * Resolves visual presentation metadata for any category slug — active,
 * planned, or not yet registered in the local theme table. Always returns a
 * cohesive editorial fallback so new database categories never crash the UI.
 */
export function getCategoryPresentation(
  categoryId: string,
  catalogOverride?: CategoryMeta[]
): CategoryMeta {
  const overrideMatch = catalogOverride?.find((cat) => cat.id === categoryId);
  const styled = CATEGORY_MAP[categoryId];

  if (overrideMatch && styled) {
    return { ...styled, ...overrideMatch };
  }
  if (styled) {
    return styled;
  }

  const label = overrideMatch?.label ?? formatSlugAsLabel(categoryId || "Media");
  return {
    id: categoryId,
    label,
    pluralLabel: overrideMatch?.pluralLabel ?? label,
    shortLabel: overrideMatch?.shortLabel ?? deriveShortCode(categoryId),
    formatFamily: overrideMatch?.formatFamily ?? "print",
    frameTreatment: overrideMatch?.frameTreatment ?? "editorial",
    displayOrder: overrideMatch?.displayOrder ?? 99,
    isActive: overrideMatch?.isActive ?? false,
    description:
      overrideMatch?.description ?? "Catalogued work in the KROMA cultural archive.",
    accentClass: "text-[#121110]",
    badgeClass: "bg-[#FAF7F0] text-[#121110] border-[#121110]/35",
    glowHex: "#121110",
    iconName: "Layers",
  };
}

export function isKnownCategory(
  categoryId: string,
  categories: CategoryMeta[]
): boolean {
  return categories.some((category) => category.id === categoryId);
}
