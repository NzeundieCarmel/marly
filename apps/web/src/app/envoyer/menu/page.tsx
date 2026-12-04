import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { lireProfil } from "@/lib/api";
import { CadreTelephone } from "@/components/cadre-telephone";
import { IconeAchats, IconeAppareil, IconeCompta, IconeMessage, IconeProfil, IconeStock } from "@/components/icones";

// Les rubriques qui ne tiennent pas dans la barre du bas du téléphone
const RUBRIQUES = [
  { href: "/envoyer/pieces", libelle: "Mes pièces envoyées", detail: "Factures, reçus et relevés déjà envoyés", Icone: IconeAppareil },
  { href: "/envoyer/stock", libelle: "Stock", detail: "Articles, quantités, réapprovisionnement", Icone: IconeStock },
  { href: "/envoyer/stock/achats", libelle: "Achats", detail: "Livraisons reçues, fournisseurs à payer", Icone: IconeAchats },
  { href: "/envoyer/compta", libelle: "Comptabilité", detail: "Trésorerie, résultat, balance", Icone: IconeCompta },
  { href: "/envoyer/messages", libelle: "Messages", detail: "Échanger avec votre cabinet", Icone: IconeMessage },
  { href: "/envoyer/profil", libelle: "Profil", detail: "Vos informations, déconnexion", Icone: IconeProfil },
];

async function ContenuMenu() {
  const profil = await lireProfil();
  if (!profil.dossier) {
    redirect("/dossiers");
  }
  const rubriques = profil.autonome ? RUBRIQUES.filter((r) => r.href !== "/envoyer/messages") : RUBRIQUES;
  return (
    <CadreTelephone nomDossier={profil.dossier.raisonSociale} actif="menu">
      <div className="flex flex-col">
        <span className="text-sm text-muted">{profil.dossier.raisonSociale}</span>
        <h1 className="text-[26px] font-bold leading-8 text-heading">Toutes les rubriques</h1>
      </div>
      <nav aria-label="Rubriques" className="overflow-hidden rounded-2xl border border-line bg-surface">
        <ul>
          {rubriques.map(({ href, libelle, detail, Icone }, i) => (
            <li key={href} className={i > 0 ? "border-t border-line" : ""}>
              <Link href={href} className="flex min-h-[64px] items-center gap-4 px-4 py-3 hover:bg-survol">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-bg text-info-ink">
                  <Icone width={22} height={22} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15px] font-bold text-heading">{libelle}</span>
                  <span className="truncate text-[13px] text-muted">{detail}</span>
                </span>
                <span aria-hidden="true" className="text-muted">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </CadreTelephone>
  );
}

export default function PageMenu() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuMenu />
    </Suspense>
  );
}