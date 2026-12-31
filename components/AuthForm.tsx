"use client";

import { FormEvent, useEffect, useState } from "react";
import { langFromTags, messages, translateApiError, type Lang } from "@/lib/i18n";
import { persistLangLocal, readStoredLang } from "@/lib/lang-client";

type Mode = "signin" | "join";

export function AuthForm({ initialLang }: { initialLang: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [mode, setMode] = useState<Mode>("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const t = messages(lang);

  useEffect(() => {
    const stored = readStoredLang();
    const browser = langFromTags(navigator.languages?.length ? navigator.languages : [navigator.language]);
    const next = stored ?? initialLang ?? browser;
    setLang(next);
    persistLangLocal(next);
  }, []);

  function chooseLang(next: Lang) {
    setLang(next);
    persistLangLocal(next);
    setError("");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(mode === "signin" ? "/api/signin" : "/api/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "signin"
            ? { username, password, language: lang }
            : { inviteCode, username, password, displayName, language: lang },
        ),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(translateApiError(lang, data?.error, t.couldNotContinue));
        setBusy(false);
        return;
      }
      window.location.reload();
    } catch {
      setError(t.couldNotContinueRetry);
      setBusy(false);
    }
  }

  return (
    <main className="unlock">
      <div className="unlock-card">
        <div className="mark" aria-hidden="true">
          <span>Æ</span>
        </div>
        <p className="eyebrow">{t.meditation}</p>
        <h1>Ænima</h1>
        <p className="lede">{mode === "signin" ? t.signInLede : t.joinLede}</p>
        <div className="lang-switch" role="group" aria-label={t.language}>
          <button type="button" className={lang === "en" ? "chip selected" : "chip"} onClick={() => chooseLang("en")}>
            {t.english}
          </button>
          <button type="button" className={lang === "fr" ? "chip selected" : "chip"} onClick={() => chooseLang("fr")}>
            {t.french}
          </button>
        </div>
        <div className="mode-row auth-tabs" role="tablist" aria-label={t.account}>
          <button
            type="button"
            className={mode === "signin" ? "chip selected" : "chip"}
            onClick={() => {
              setMode("signin");
              setError("");
            }}
          >
            {t.signIn}
          </button>
          <button
            type="button"
            className={mode === "join" ? "chip selected" : "chip"}
            onClick={() => {
              setMode("join");
              setError("");
            }}
          >
            {t.joinWithInvite}
          </button>
        </div>
        <form onSubmit={onSubmit}>
          {mode === "join" ? (
            <>
              <label htmlFor="invite">{t.inviteCode}</label>
              <input
                id="invite"
                name="invite"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
                required
              />
            </>
          ) : null}
          <label htmlFor="username">{t.username}</label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
          {mode === "join" ? (
            <>
              <label htmlFor="displayName">{t.displayName}</label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                autoComplete="nickname"
                placeholder={t.optional}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </>
          ) : null}
          <label htmlFor="password">{t.password}</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error ? <p className="error">{error}</p> : null}
          <button type="submit" disabled={busy || password.length === 0 || username.length === 0}>
            {busy ? t.pleaseWait : mode === "signin" ? t.signIn : t.createAccount}
          </button>
        </form>
      </div>
    </main>
  );
}
