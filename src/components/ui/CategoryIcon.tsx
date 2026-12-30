import {
  BookMarked,
  BookOpen,
  BookOpenText,
  Clapperboard,
  Disc3,
  FileText,
  Film,
  Gamepad2,
  Headphones,
  Layers,
  PanelsTopLeft,
  Radio,
  ScrollText,
  Sparkles,
  Tv,
  type LucideProps,
} from "lucide-react";
import { getCategoryPresentation } from "@/lib/category-registry";
import type { CategoryIconName, MediaCategory } from "@/types/media";

const ICONS: Record<CategoryIconName, React.ComponentType<LucideProps>> = {
  Sparkles,
  BookOpenText,
  Film,
  Tv,
  Gamepad2,
  BookMarked,
  Disc3,
  ScrollText,
  BookOpen,
  Clapperboard,
  PanelsTopLeft,
  FileText,
  Layers,
  Headphones,
  Radio,
};

interface CategoryIconProps extends LucideProps {
  category: MediaCategory;
}

export function CategoryIcon({ category, ...props }: CategoryIconProps) {
  const iconName = getCategoryPresentation(category).iconName;
  const Icon = ICONS[iconName] ?? Layers;
  return <Icon {...props} />;
}
