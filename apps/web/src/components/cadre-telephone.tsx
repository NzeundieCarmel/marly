import Link from "next/link";
import { Suspense, type ReactNode, type SVGProps } from "react";
import { initiales } from "@/lib/format";
import { BoutonTheme } from "./bouton-theme";
import { LienMessages } from "./lien-messages";
import {
  IconeAccueil,
  IconeAchats,
  IconeAppareil,
  IconeCaisse,
  IconeCompta,
  IconeMessage,
  IconeProfil,
  IconeStock,
  Monogramme,
} from "./icones";
import { IconeFacture } from "./icone-facture";

export type Onglet =
  | "accueil"
  | "envoyer"
  | "pieces"
  | "factures"
  | "caisse"
  | "achats"
  | "compta"
  | "stock"
  | "messages"
  | "profil"
  | "menu";

interface Entree {
  href: string;
  libelle: string;
  Icone: typeof IconeAppareil;
  // Pages pour lesquelles l'entrée est mise en avant
  pour: Onglet[];
}

// Icône « Plus » : trois points, pour le menu des autres rubriques
function IconePlus(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

// Barre du bas du téléphone : les gestes du quotidien, l'envoi d'une pièce au centre
const ONGLETS_GAUCHE: Entree[] = [
  { href: "/envoyer/accueil", libelle: "Accueil", Icone: IconeAccueil, pour: ["accueil"] },
  { href: "/envoyer/caisse", libelle: "Caisse", Icone: IconeCaisse, pour: ["caisse"] },
];
const ONGLETS_DROITE: Entree[] = [
  { href: "/envoyer/factures", libelle: "Factures", Icone: IconeFacture, pour: ["factures"] },
  { href: "/envoyer/menu", libelle: "Plus", Icone: IconePlus as typeof IconeAppareil, pour: ["menu", "stock", "achats", "compta", "messages", "profil"] },
];

// Menu latéral de l'ordinateur : toutes les rubriques
const MENU: Entree[] = [
  { href: "/envoyer/accueil", libelle: "Accueil", Icone: IconeAccueil, pour: ["accueil"] },
  { href: "/envoyer/caisse", libelle: "Caisse", Icone: IconeCaisse, pour: ["caisse"] },
  { href: "/envoyer/factures", libelle: "Factures et devis", Icone: IconeFacture, pour: ["factures"] },
  { href: "/envoyer/stock/achats", libelle: "Achats", Icone: IconeAchats, pour: ["achats"] },
  { href: "/envoyer/stock", libelle: "Stock", Icone: IconeStock, pour: ["stock"] },
  { href: "/envoyer/compta", libelle: "Comptabilité", Icone: IconeCompta, pour: ["compta"] },
  { href: "/envoyer", libelle: "Pièces", Icone: IconeAppareil, pour: ["envoyer", "pieces"] },
  { href: "/envoyer/messages", libelle: "Messages", Icone: IconeMessage, pour: ["messages"] },
  { href: "/envoyer/profil", libelle: "Profil", Icone: IconeProfil, pour: ["profil"] },
];

function EntreeBarre({ entree, actif }: { entree: Entree; actif: Onglet }) {
  const { href, libelle, Icone, pour } = entree;
  const courant = pour.includes(actif);
  return (
    <Link
      href={href}
      aria-current={courant ? "page" : undefined}
      className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs ${
        courant ? "font-bold text-heading" : "font-medium text-muted"
      }`}
    >
      <Icone width={22} height={22} />
      {libelle}
    </Link>
  );
}

export function CadreTelephone({
  nomDossier,
  actif,
  large = false,
  children,
}: {
  nomDossier: string;
  actif: Onglet;
  // Pages riches (accueil, caisse) : plus de largeur sur ordinateur
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-page text-ink lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-1 bg-[#10294A] px-3.5 py-5 text-[#D6DEEA] lg:flex">
        <Link href="/envoyer/accueil" className="mb-5 flex items-center gap-2.5 px-2 text-xl font-bold text-white">
          <Monogramme taille={34} />
          Marly
        </Link>
        <nav aria-label="Menu principal" className="flex flex-col gap-1">
          {MENU.map(({ href, libelle, Icone, pour }) => {
            const courant = pour.includes(actif);
            return (
              <Link
                key={href}
                href={href}
                aria-current={courant ? "page" : undefined}
                className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${
                  courant ? "bg-[#1F3D66] font-bold text-white" : "hover:bg-[#1F3D66] hover:text-white"
                }`}
              >
                <Icone width={20} height={20} />
                {libelle}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-[#2A4A75] px-2 pt-3.5 text-[13px] leading-[18px]">
          <strong className="block truncate text-sm text-white" title={nomDossier}>
            {nomDossier}
          </strong>
        </div>
      </aside>

      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col lg:mx-0 lg:max-w-none lg:flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface px-5 py-3 lg:px-8">
          <Link href="/envoyer/accueil" aria-label="Accueil" className="flex items-center gap-2.5 lg:hidden">
            <Monogramme taille={32} />
            <span className="text-xl font-bold text-heading">Marly</span>
          </Link>
          <span className="hidden truncate text-base font-bold text-heading lg:block">{nomDossier}</span>
          <div className="flex items-center gap-1">
            <Suspense fallback={null}>
              <LienMessages />
            </Suspense>
            <BoutonTheme />
            <Link
              href="/envoyer/profil"
              title={nomDossier}
              aria-label={`Profil de ${nomDossier}`}
              className="flex h-11 w-11 items-center justify-center rounded-full"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-info-bg text-[13px] font-bold text-info-ink">
                {initiales(nomDossier)}
              </span>
            </Link>
          </div>
        </header>

        <main
          className={`flex flex-1 flex-col gap-[18px] px-5 py-5 lg:mx-auto lg:w-full lg:px-8 lg:py-7 ${
            large ? "lg:max-w-[1180px]" : "lg:max-w-[760px]"
          }`}
        >
          {children}
        </main>

        <nav
          aria-label="Navigation principale"
          className="sticky bottom-0 z-20 flex justify-around border-t border-line bg-surface px-2 pb-[max(14px,env(safe-area-inset-bottom))] pt-2 lg:hidden"
        >
          {ONGLETS_GAUCHE.map((o) => (
            <EntreeBarre key={o.href} entree={o} actif={actif} />
          ))}
          <Link
            href="/envoyer"
            aria-current={actif === "envoyer" || actif === "pieces" ? "page" : undefined}
            className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1 text-xs font-bold text-heading"
          >
            <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-action text-white shadow-lg ring-4 ring-surface">
              <IconeAppareil width={26} height={26} />
            </span>
            Pièce
          </Link>
          {ONGLETS_DROITE.map((o) => (
            <EntreeBarre key={o.href} entree={o} actif={actif} />
          ))}
        </nav>
      </div>
    </div>
  );
}