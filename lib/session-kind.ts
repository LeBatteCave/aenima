export type SessionKind = "training" | "yoga";

export function sessionKind(value: string | null | undefined): SessionKind {
  return value === "yoga" ? "yoga" : "training";
}
