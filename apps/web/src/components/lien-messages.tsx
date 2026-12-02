import Link from "next/link";
import { lireMesNonLus } from "@/lib/api";
import { IconeMessage } from "./icones";

// Bouton « Messages » du téléphone, avec le nombre de messages non lus du cabinet
export async function LienMessages() {
  const { nonLus, avecCabinet } = await lireMesNonLus();
  if (!avecCabinet) return null;
  return (
    <Link
      href="/envoyer/messages"
      aria-label={nonLus > 0 ? `Messages, ${nonLus} non lu${nonLus > 1 ? "s" : ""}` : "Messages de votre cabinet"}
      className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-survol"
    >
      <IconeMessage width={22} height={22} />
      {nonLus > 0 && (
        <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-ink px-1 text-[11px] font-bold text-white">
          {nonLus}
        </span>
      )}
    </Link>
  );
}