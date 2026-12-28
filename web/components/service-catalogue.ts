import type { IconName } from "./icon";

export const testingServices = {
  feed: { title: "Feed Testing", description: "Quality analysis for optimal nutrition", icon: "feed", color: "#2196F3" },
  soil: { title: "Soil Testing", description: "Healthy soil, healthy growth", icon: "soil", color: "#388E3C" },
  water: { title: "Water Testing", description: "Pure water, healthier life", icon: "water", color: "#0288D1" },
  plant: { title: "Plant / Forage Testing", description: "Better forage, greater productivity", icon: "wheat", color: "#43A047" },
  nutrition: { title: "Proximate & Nutritional Analysis", description: "Know the nutritional value", icon: "chart", color: "#1976D2" },
  chemical: { title: "Physico-Chemical Parameters", description: "Measure. Analyze. Assure.", icon: "tubes", color: "#1565C0" },
  mineral: { title: "Mineral Analysis", description: "Essential minerals for better health", icon: "atom", color: "#2196F3" },
  molasses: { title: "Molasses Analysis", description: "Optimize quality, maximize value", icon: "beaker", color: "#795548" },
  mycotoxin: { title: "Mycotoxin Analysis", description: "Detect. Prevent. Protect.", icon: "microscope", color: "#0D47A1" },
  oil: { title: "Oil & Fat Analysis", description: "Fat quality & composition", icon: "water", color: "#1565C0" },
  other: { title: "Other Testing", description: "Custom testing solutions", icon: "dna", color: "#1565C0" },
} satisfies Record<string, { title: string; description: string; icon: IconName; color: string }>;

export type ServiceKey = keyof typeof testingServices;

export const serviceOrder: ServiceKey[] = [
  "feed", "soil", "water", "plant", "nutrition", "chemical", "mineral", "molasses", "mycotoxin", "oil",
];
