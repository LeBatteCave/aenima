export type WeightUnit = "lb" | "kg";

export const DEFAULT_WEIGHT_UNIT: WeightUnit = "lb";
export const LB_PER_KG = 2.2046226218487757;

export function isWeightUnit(value: unknown): value is WeightUnit {
  return value === "lb" || value === "kg";
}

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return unit === "lb" ? kg * LB_PER_KG : kg;
}

export function unitToKg(value: number, unit: WeightUnit): number {
  return unit === "lb" ? value / LB_PER_KG : value;
}

export function roundWeight(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function formatWeight(kg: number, unit: WeightUnit, lang: "en" | "fr"): string {
  const value = roundWeight(kgToUnit(kg, unit), 1);
  const locale = lang === "fr" ? "fr-CA" : "en-CA";
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(value)} ${unit}`;
}

export function parseWeightInput(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}
