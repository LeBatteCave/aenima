import { cookies, headers } from "next/headers";
import { AuthForm } from "@/components/AuthForm";
import { AenimaApp } from "@/components/AenimaApp";
import { SESSION_COOKIE, getSessionUser } from "@/lib/auth";
import { isLang, langFromAcceptLanguage, LANG_COOKIE, type Lang } from "@/lib/i18n";
import { ensureAppReady } from "@/lib/users";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function resolveLang(saved: string | null | undefined, cookie: string | undefined, accept: string | null): Lang {
  if (isLang(saved)) return saved;
  if (isLang(cookie)) return cookie;
  return langFromAcceptLanguage(accept);
}

export default async function Page() {
  await ensureAppReady();
  const jar = await cookies();
  const headerStore = await headers();
  const user = await getSessionUser(jar.get(SESSION_COOKIE)?.value);
  const lang = resolveLang(user?.language, jar.get(LANG_COOKIE)?.value, headerStore.get("accept-language"));
  if (!user) return <AuthForm initialLang={lang} />;
  return (
    <AenimaApp
      username={user.username}
      displayName={user.displayName}
      isOwner={user.isOwner}
      initialLang={lang}
      savedLang={user.language}
      savedTimedSeconds={user.lastTimedSeconds}
      savedWeightUnit={user.weightUnit}
    />
  );
}
