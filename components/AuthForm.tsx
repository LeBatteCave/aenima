"use client";

import { FormEvent, useState } from "react";

type Mode = "signin" | "join";

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
            ? { username, password }
            : { inviteCode, username, password, displayName },
        ),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error || "Could not continue.");
        setBusy(false);
        return;
      }
      window.location.reload();
    } catch {
      setError("Could not continue. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="unlock">
      <div className="unlock-card">
        <div className="mark" aria-hidden="true">
          <span>Æ</span>
        </div>
        <p className="eyebrow">Meditation</p>
        <h1>Ænima</h1>
        <p className="lede">
          {mode === "signin"
            ? "Sign in to your private meditation log."
            : "Join with an invite code from the owner."}
        </p>
        <div className="mode-row auth-tabs" role="tablist" aria-label="Account">
          <button
            type="button"
            className={mode === "signin" ? "chip selected" : "chip"}
            onClick={() => {
              setMode("signin");
              setError("");
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "join" ? "chip selected" : "chip"}
            onClick={() => {
              setMode("join");
              setError("");
            }}
          >
            Join with invite code
          </button>
        </div>
        <form onSubmit={onSubmit}>
          {mode === "join" ? (
            <>
              <label htmlFor="invite">Invite code</label>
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
          <label htmlFor="username">Username</label>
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
              <label htmlFor="displayName">Display name</label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                autoComplete="nickname"
                placeholder="Optional"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </>
          ) : null}
          <label htmlFor="password">Password</label>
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
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </main>
  );
}
