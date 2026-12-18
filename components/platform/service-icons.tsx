import {
  Car,
  ShoppingBag,
  ClipboardCheck,
  Heart,
  Image as ImageIcon,
  Map as MapIcon,
  Plane,
  Shield,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  car: Car,
  plane: Plane,
  heart: Heart,
  map: MapIcon,
  image: ImageIcon,
  shield: Shield,
  clipboard: ClipboardCheck,
  bag: ShoppingBag,
};

/** The icon for a registry icon key. Unknown keys get a neutral sparkle, so a new service never breaks the page. */
export function serviceIcon(key: string): LucideIcon {
  return ICONS[key] ?? Sparkles;
}
