"use client";

import { FormEvent, useEffect, useState } from "react";
import { formatWhen, messages, type Lang } from "@/lib/i18n";

type ContactView = "suggestion" | "review" | "messages";

type ContactMessage = {
  id: string;
  username: string;
  kind: "suggestion" | "review";
  stars: number | null;
  body: string;
  createdAt: string;
};

export function ContactPanel({
  lang,
  isOwner,
  onStatus,
}: {
  lang: Lang;
  isOwner: boolean;
  onStatus: (message: string) => void;
}) {
  const t = messages(lang);
  const [view, setView] = useState<ContactView>("suggestion");
  const [text, setText] = useState("");
  const [stars, setStars] = useState(0);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<ContactMessage[]>([]);
  const owner = isOwner;

  useEffect(() => {
    if (!owner || view !== "messages") return;
    let cancelled = false;
    void fetch("/api/contact")
      .then(async (response) => {
        if (!response.ok) throw new Error("load");
        return (await response.json()) as { messages: ContactMessage[] };
      })
      .then((data) => {
        if (!cancelled) setItems(data.messages);
      })
      .catch(() => {
        if (!cancelled) onStatus(t.contactLoadFailed);
      });
    return () => {
      cancelled = true;
    };
  }, [owner, view, onStatus, t.contactLoadFailed]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const kind = view === "review" ? "review" : "suggestion";
    if (text.trim() === "" || (kind === "review" && stars < 1)) return;
    setBusy(true);
    setSent(false);
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, body: text, stars: kind === "review" ? stars : null }),
    });
    setBusy(false);
    if (!response.ok) {
      onStatus(t.contactSendFailed);
      return;
    }
    setText("");
    setStars(0);
    setSent(true);
  }

  const tabs: Array<[ContactView, string]> = [
    ["suggestion", t.suggestions],
    ["review", t.review],
  ];
  if (owner) tabs.push(["messages", t.messages]);

  return (
    <>
      <div className={owner ? "tabs three" : "tabs"} role="tablist" aria-label={t.contactUs}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className={view === id ? "tab selected" : "tab"}
            aria-selected={view === id}
            onClick={() => {
              setView(id);
              setSent(false);
              setText("");
              setStars(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "messages" && owner ? (
        <section className="panel">
          <h2>{t.messages}</h2>
          {items.length === 0 ? <p className="empty">{t.noMessages}</p> : null}
          <ul className="history">
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.username}</strong>
                  <span>
                    {item.kind === "review" ? t.review : t.suggestions}
                    {item.kind === "review" && item.stars ? ` · ${item.stars}/5` : ""}
                  </span>
                  <span>{formatWhen(item.createdAt, lang)}</span>
                  <em>{item.body}</em>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="panel">
          <h2>{view === "review" ? t.review : t.suggestions}</h2>
          <form className="stack-form" onSubmit={(event) => void send(event)}>
            {view === "review" ? (
              <div className="star-row" role="group" aria-label={t.stars}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={stars >= value ? "chip selected" : "chip"}
                    aria-pressed={stars === value}
                    aria-label={`${value}`}
                    onClick={() => setStars(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            ) : null}
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              aria-label={view === "review" ? t.review : t.suggestions}
              required
            />
            <button type="submit" className="primary" disabled={busy}>
              {t.send}
            </button>
          </form>
          {sent ? <p className="status">{t.sentThanks}</p> : null}
        </section>
      )}
    </>
  );
}
