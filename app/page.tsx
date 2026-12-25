import { cookies } from "next/headers";
import { AuthForm } from "@/components/AuthForm";
import { AenimaApp } from "@/components/AenimaApp";
import { SESSION_COOKIE, getSessionUser } from "@/lib/auth";
import { ensureAppReady } from "@/lib/users";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Page() {
  await ensureAppReady();
  const jar = await cookies();
  const user = await getSessionUser(jar.get(SESSION_COOKIE)?.value);
  if (!user) return <AuthForm />;
  return <AenimaApp username={user.username} displayName={user.displayName} isOwner={user.isOwner} />;
}
