import { randomUUID } from "node:crypto";
import { getAppPassword } from "./secret";
import { sql } from "./db";
import {
  createInviteCode,
  hashPassword,
  inviteCodesMatch,
  normalizeUsername,
  usernameLookupKey,
  validNewPassword,
  validUsername,
  verifyPassword,
} from "./password";
import { DEFAULT_WEIGHT_UNIT, isWeightUnit, type WeightUnit } from "./units";

export type AppUser = {
  id: string;
  username: string;
  displayName: string;
  isOwner: boolean;
  language: "en" | "fr" | null;
  lastTimedSeconds: number | null;
  weightUnit: WeightUnit;
};

type UserRow = {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  is_owner: boolean;
  language: string | null;
  last_timed_seconds: number | string | null;
  weight_unit: string | null;
};

const USER_COLUMNS =
  "id, username, display_name, password_hash, is_owner, language, last_timed_seconds, weight_unit";

const ready = globalThis as unknown as { aenimaReady?: Promise<void> };

function viewUser(
  row: Pick<UserRow, "id" | "username" | "display_name" | "is_owner" | "language" | "last_timed_seconds" | "weight_unit">,
): AppUser {
  const seconds = row.last_timed_seconds == null ? null : Number(row.last_timed_seconds);
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    isOwner: Boolean(row.is_owner),
    language: row.language === "en" || row.language === "fr" ? row.language : null,
    lastTimedSeconds: seconds != null && Number.isInteger(seconds) ? seconds : null,
    weightUnit: isWeightUnit(row.weight_unit) ? row.weight_unit : DEFAULT_WEIGHT_UNIT,
  };
}

export async function ensureAppReady(): Promise<void> {
  ready.aenimaReady ??= bootstrap().catch((error: unknown) => {
    ready.aenimaReady = undefined;
    throw error;
  });
  await ready.aenimaReady;
}

async function bootstrap(): Promise<void> {
  await ensureInviteCode();
  await renameLegacyOwner();
  const owner = await getOwner();
  if (owner) return;
  const password = getAppPassword();
  if (!password) return;
  await sql(
    `insert into users (id, username, display_name, password_hash, is_owner)
     values ($1, $2, $3, $4, true)
     on conflict do nothing`,
    [randomUUID(), "Le Batte Cave", "Le Batte Cave", await hashPassword(password)],
  );
}

async function renameLegacyOwner(): Promise<void> {
  await sql(
    `update users
     set username = $1,
         display_name = $1
     where is_owner = true
       and lower(username) = $2`,
    ["Le Batte Cave", "planificologue"],
  );
}

async function getOwner(): Promise<UserRow | null> {
  const rows = await sql<UserRow>(
    `select ${USER_COLUMNS}
     from users
     where is_owner = true
     limit 1`,
  );
  return rows[0] ?? null;
}

async function ensureInviteCode(): Promise<void> {
  const existing = await sql<{ value: string }>(`select value from app_settings where key = $1`, ["invite_code"]);
  if (existing[0]?.value) return;
  await sql(`insert into app_settings (key, value) values ($1, $2) on conflict (key) do nothing`, [
    "invite_code",
    createInviteCode(),
  ]);
}

export async function getInviteCode(): Promise<string | null> {
  await ensureAppReady();
  const rows = await sql<{ value: string }>(`select value from app_settings where key = $1`, ["invite_code"]);
  return rows[0]?.value ?? null;
}

export async function regenerateInviteCode(): Promise<string> {
  await ensureAppReady();
  const code = createInviteCode();
  await sql(
    `insert into app_settings (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    ["invite_code", code],
  );
  return code;
}

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  await ensureAppReady();
  const rows = await sql<UserRow>(
    `select ${USER_COLUMNS}
     from users
     where lower(username) = $1
     limit 1`,
    [usernameLookupKey(username)],
  );
  return rows[0] ?? null;
}

export async function authenticateUser(username: string, password: string): Promise<AppUser | null> {
  const user = await findUserByUsername(username);
  if (!user) {
    await verifyPassword(password, "scrypt$00$00");
    return null;
  }
  if (!(await verifyPassword(password, user.password_hash))) return null;
  return viewUser(user);
}

export async function createInvitedUser(input: {
  inviteCode: string;
  username: string;
  password: string;
  displayName?: string;
}): Promise<{ user?: AppUser; error?: string; status: number; invalidInvite?: boolean }> {
  await ensureAppReady();
  const expected = await getInviteCode();
  if (!expected || !inviteCodesMatch(input.inviteCode, expected)) {
    return { error: "Invalid invite code", status: 401, invalidInvite: true };
  }

  const username = normalizeUsername(input.username);
  if (!validUsername(username)) {
    return { error: "Use 3 to 32 letters, numbers, spaces, or underscores.", status: 400 };
  }
  if (!validNewPassword(input.password)) {
    return { error: "Password must be 8 to 128 characters.", status: 400 };
  }
  const displayName = (input.displayName ?? "").trim() || username;
  if (displayName.length > 40) {
    return { error: "Display name is too long.", status: 400 };
  }

  const id = randomUUID();
  try {
    await sql(
      `insert into users (id, username, display_name, password_hash, is_owner)
       values ($1, $2, $3, $4, false)`,
      [id, username, displayName, await hashPassword(input.password)],
    );
  } catch {
    return { error: "That username is taken.", status: 409 };
  }
  return {
    user: { id, username, displayName, isOwner: false, language: null, lastTimedSeconds: null, weightUnit: DEFAULT_WEIGHT_UNIT },
    status: 201,
  };
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<string | null> {
  if (!validNewPassword(newPassword)) return "Password must be 8 to 128 characters.";
  const rows = await sql<UserRow>(
    `select ${USER_COLUMNS} from users where id = $1`,
    [userId],
  );
  const user = rows[0];
  if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
    return "Current password is incorrect.";
  }
  await sql(`update users set password_hash = $1 where id = $2`, [await hashPassword(newPassword), userId]);
  return null;
}

export async function getUserById(id: string): Promise<AppUser | null> {
  const rows = await sql<UserRow>(
    `select ${USER_COLUMNS} from users where id = $1`,
    [id],
  );
  return rows[0] ? viewUser(rows[0]) : null;
}

export async function setUserLanguage(userId: string, language: "en" | "fr"): Promise<void> {
  await sql(`update users set language = $1 where id = $2`, [language, userId]);
}

export async function setUserTimedSeconds(userId: string, seconds: number): Promise<void> {
  await sql(`update users set last_timed_seconds = $1 where id = $2`, [seconds, userId]);
}

export async function setUserWeightUnit(userId: string, unit: WeightUnit): Promise<void> {
  await sql(`update users set weight_unit = $1 where id = $2`, [unit, userId]);
}
