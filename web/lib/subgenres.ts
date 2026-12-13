import {
  BookOpenIcon,
  ClockIcon,
  CoffeeIcon,
  CompassIcon,
  CrownIcon,
  EyeIcon,
  FeatherIcon,
  FlameIcon,
  GhostIcon,
  HourglassIcon,
  KeyRoundIcon,
  LampIcon,
  MoonIcon,
  SearchIcon,
  SparklesIcon,
  SunIcon,
  SwordsIcon,
  VenetianMaskIcon,
  type LucideIcon,
} from "lucide-react"

export interface SubgenreStyle {
  hex: string
  dotClass: string
  softBg: string
  border: string
  icon: LucideIcon
}

export const SUBGENRE_STYLES: Record<string, SubgenreStyle> = {
  "arcane-mystery": {
    hex: "#cf7b34", // smoldering coal ember
    dotClass: "bg-amber-600",
    softBg: "rgba(207, 123, 52, 0.14)",
    border: "rgba(207, 123, 52, 0.36)",
    icon: SearchIcon,
  },
  "dragons-mythic-beasts": {
    hex: "#b84533", // dragonfire rust-crimson
    dotClass: "bg-red-700",
    softBg: "rgba(184, 69, 51, 0.14)",
    border: "rgba(184, 69, 51, 0.36)",
    icon: FlameIcon,
  },
  "elemental-spellcraft": {
    hex: "#588c86", // storm-verdigris
    dotClass: "bg-teal-700",
    softBg: "rgba(88, 140, 134, 0.14)",
    border: "rgba(88, 140, 134, 0.36)",
    icon: SparklesIcon,
  },
  "locked-room-puzzle": {
    hex: "#9e2f3c", // dried blood-wax crimson
    dotClass: "bg-rose-800",
    softBg: "rgba(158, 47, 60, 0.15)",
    border: "rgba(158, 47, 60, 0.38)",
    icon: KeyRoundIcon,
  },
  "whimsical-folklore": {
    hex: "#6d8c68", // pressed nightshade moss
    dotClass: "bg-emerald-800",
    softBg: "rgba(109, 140, 104, 0.14)",
    border: "rgba(109, 140, 104, 0.34)",
    icon: MoonIcon,
  },
  "cozy-tavern-hearth": {
    hex: "#c9964c", // warm tallow brass
    dotClass: "bg-amber-700",
    softBg: "rgba(201, 150, 76, 0.14)",
    border: "rgba(201, 150, 76, 0.34)",
    icon: CoffeeIcon,
  },
  "cozy-whodunit": {
    hex: "#b5695a", // antique terracotta wax
    dotClass: "bg-orange-800",
    softBg: "rgba(181, 105, 90, 0.14)",
    border: "rgba(181, 105, 90, 0.34)",
    icon: CompassIcon,
  },
  "dark-romantasy": {
    hex: "#a64d68", // moonlit blood-rose velvet
    dotClass: "bg-rose-900",
    softBg: "rgba(166, 77, 104, 0.16)",
    border: "rgba(166, 77, 104, 0.4)",
    icon: SwordsIcon,
  },
  bibliomystery: {
    hex: "#a88d65", // aged parchment ochre
    dotClass: "bg-stone-500",
    softBg: "rgba(168, 141, 101, 0.14)",
    border: "rgba(168, 141, 101, 0.34)",
    icon: BookOpenIcon,
  },
  "gaslamp-manners": {
    hex: "#c79a3b", // sulphur gaslamp gold
    dotClass: "bg-yellow-700",
    softBg: "rgba(199, 154, 59, 0.14)",
    border: "rgba(199, 154, 59, 0.34)",
    icon: LampIcon,
  },
  "historical-mystery": {
    hex: "#8e735b", // iron-gall sepia
    dotClass: "bg-amber-900",
    softBg: "rgba(142, 115, 91, 0.14)",
    border: "rgba(142, 115, 91, 0.34)",
    icon: HourglassIcon,
  },
  "atmospheric-noir": {
    hex: "#61768c", // wet cobblestone slate
    dotClass: "bg-slate-600",
    softBg: "rgba(97, 118, 140, 0.15)",
    border: "rgba(97, 118, 140, 0.36)",
    icon: FeatherIcon,
  },
  // Frontier & adjacent genres (<75% horizon nudges)
  "mythic-retelling": {
    hex: "#d49b4b", // antique oracle bronze-gold
    dotClass: "bg-amber-500",
    softBg: "rgba(212, 155, 75, 0.15)",
    border: "rgba(212, 155, 75, 0.38)",
    icon: SunIcon,
  },
  "epic-political-fantasy": {
    hex: "#c46b48", // imperial lacquer vermilion
    dotClass: "bg-orange-700",
    softBg: "rgba(196, 107, 72, 0.15)",
    border: "rgba(196, 107, 72, 0.38)",
    icon: CrownIcon,
  },
  "arcane-heist-noir": {
    hex: "#4f8a8b", // canal-night verdigris
    dotClass: "bg-teal-600",
    softBg: "rgba(79, 138, 139, 0.15)",
    border: "rgba(79, 138, 139, 0.38)",
    icon: VenetianMaskIcon,
  },
  "historical-speculative": {
    hex: "#9b7e63", // archival vellum umber
    dotClass: "bg-stone-500",
    softBg: "rgba(155, 126, 99, 0.15)",
    border: "rgba(155, 126, 99, 0.38)",
    icon: ClockIcon,
  },
  "weird-surreal": {
    hex: "#9a72b0", // labyrinthine amethyst ink
    dotClass: "bg-purple-700",
    softBg: "rgba(154, 114, 176, 0.16)",
    border: "rgba(154, 114, 176, 0.4)",
    icon: EyeIcon,
  },
  "folk-horror-haunting": {
    hex: "#824554", // manor-rot burgundy
    dotClass: "bg-rose-900",
    softBg: "rgba(130, 69, 84, 0.16)",
    border: "rgba(130, 69, 84, 0.4)",
    icon: GhostIcon,
  },
}

const DEFAULT_STYLE: SubgenreStyle = {
  hex: "#8a8275",
  dotClass: "bg-stone-500",
  softBg: "rgba(138, 130, 117, 0.12)",
  border: "rgba(138, 130, 117, 0.28)",
  icon: CompassIcon,
}

export function getSubgenreStyle(tag?: string): SubgenreStyle {
  if (!tag) return DEFAULT_STYLE
  return SUBGENRE_STYLES[tag] ?? DEFAULT_STYLE
}

export function getPrimarySubgenre(tags?: string[]): {
  tag: string
  style: SubgenreStyle
} {
  const primary = tags?.[0] ?? "arcane-mystery"
  return { tag: primary, style: getSubgenreStyle(primary) }
}
