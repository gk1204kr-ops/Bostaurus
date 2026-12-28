import {
  ArrowRight, Atom, Beaker, BookOpen, ChartNoAxesCombined, Check,
  ChevronRight, Clock, Dna, Droplets, FileText, FlaskConical, Leaf,
  MapPin, Menu, Microscope, Package, Phone, ShieldCheck, Sprout,
  TestTubes, Truck, Wheat,
} from "lucide-react";

const icons = {
  arrow: ArrowRight,
  atom: Atom,
  beaker: Beaker,
  book: BookOpen,
  chart: ChartNoAxesCombined,
  check: Check,
  chevron: ChevronRight,
  clock: Clock,
  dna: Dna,
  document: FileText,
  feed: FlaskConical,
  leaf: Leaf,
  location: MapPin,
  menu: Menu,
  microscope: Microscope,
  package: Package,
  phone: Phone,
  shield: ShieldCheck,
  soil: Sprout,
  tubes: TestTubes,
  truck: Truck,
  water: Droplets,
  wheat: Wheat,
} as const;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const LucideIcon = icons[name];
  return <LucideIcon aria-hidden="true" size={size} strokeWidth={1.8} />;
}
