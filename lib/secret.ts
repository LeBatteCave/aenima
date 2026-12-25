import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const localState = globalThis as unknown as { aenimaLocalPassword?: string };

export function getAppPassword(): string | null {
  const fromEnv = process.env.AENIMA_APP_PASSWORD?.trim() ?? "";
  if (fromEnv !== "") return fromEnv;
  const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  if (published) return null;
  if (!localState.aenimaLocalPassword) {
    localState.aenimaLocalPassword = randomBytes(18).toString("base64url");
    try {
      writeFileSync("/tmp/aenima-local-password", localState.aenimaLocalPassword, { mode: 0o600 });
    } catch {
      // Local preview can still sign in if the file cannot be written.
    }
  }
  return localState.aenimaLocalPassword;
}
