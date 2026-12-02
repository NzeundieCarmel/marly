import type { MessageDiscussion } from "@/lib/api";

const heure = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Douala",
});

// Le fil d'une discussion : mes messages à droite, ceux de l'autre côté à gauche
export function FilMessages({
  messages,
  cote,
  vide,
}: {
  messages: MessageDiscussion[];
  cote: "cabinet" | "entreprise";
  vide: string;
}) {
  if (messages.length === 0) {
    return <p className="rounded-2xl border border-line bg-surface px-5 py-6 text-sm text-muted">{vide}</p>;
  }
  return (
    <ol aria-label="Messages" className="flex flex-col gap-3">
      {messages.map((m) => {
        const moi = m.deCabinet === (cote === "cabinet");
        return (
          <li key={m.id} className={`flex flex-col gap-1 ${moi ? "items-end" : "items-start"}`}>
            <span className="px-1 text-[12px] text-muted">
              {m.auteurNom} · {heure.format(new Date(m.creeLe))}
              {moi && m.luLe ? " · Lu" : ""}
            </span>
            <p
              className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-4 py-2.5 text-[15px] leading-[22px] ${
                moi ? "rounded-br-md bg-action text-white" : "rounded-bl-md border border-line bg-surface text-ink"
              }`}
            >
              {m.texte}
            </p>
          </li>
        );
      })}
    </ol>
  );
}