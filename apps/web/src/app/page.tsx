import Link from "next/link";
import type { Metadata } from "next";
import { CadrePublic } from "@/components/cadre-public";

export const metadata: Metadata = {
  title: "Marly · Comptabilité connectée pour cabinets et PME au Cameroun",
  description:
    "Le gérant envoie ses pièces en photo, le cabinet valide les écritures SYSCOHADA, prépare les déclarations et conseille. Gratuit pendant le lancement.",
};

const CABINET = [
  "Pièces reçues en photo, écritures SYSCOHADA proposées, validation en série",
  "Export vers Sage, reprise de balance, révision des comptes",
  "Calendrier fiscal : TVA, acompte, CNPS, DSF et IGS de tous les clients",
  "États financiers SYSCOHADA et DSF préremplie sur le modèle de la DGI",
  "Paie : bulletins, CNPS, IRPP et écriture de paie automatiques",
  "Lettres de mission, factures d'honoraires et encaissements",
  "Bilan du mois publié au client, messagerie et relances automatiques",
];

const ENTREPRISE = [
  "Vos factures et reçus en photo, rangés par mois",
  "Factures et devis conformes, envoyés par lien",
  "Caisse, mobile money et stock au quotidien",
  "Vos chiffres du mois expliqués par votre cabinet",
  "Les messages et les demandes de votre comptable au même endroit",
];

const CONFIANCE = [
  { titre: "Données hébergées dans l'Union européenne", texte: "Serveur en France, connexion chiffrée (HTTPS)." },
  { titre: "Sauvegarde chaque nuit", texte: "Les 14 dernières nuits sont conservées." },
  { titre: "Accès cloisonnés", texte: "Chaque entreprise ne voit que son dossier ; chaque cabinet, ses clients." },
];

export default function Accueil() {
  return (
    <CadrePublic>
      <section className="flex flex-col items-start gap-5 py-6">
        <h1 className="max-w-[760px] text-[34px] font-bold leading-[42px] text-heading sm:text-[42px] sm:leading-[50px]">
          La comptabilité de vos clients, sans courir après les pièces.
        </h1>
        <p className="max-w-[680px] text-lg leading-[28px] text-muted">
          Marly relie le cabinet comptable et les PME qu&apos;il suit. Le gérant envoie ses pièces depuis son téléphone ;
          le cabinet valide les écritures proposées, prépare les déclarations et conseille.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/inscription"
            className="flex h-12 items-center rounded-xl bg-action px-6 font-bold text-white hover:bg-action-hover"
          >
            Créer le compte du cabinet
          </Link>
          <Link
            href="/inscription/entreprise"
            className="flex h-12 items-center rounded-xl border border-line-strong bg-surface px-6 font-medium hover:bg-survol"
          >
            Je suis une entreprise
          </Link>
        </div>
        <p className="rounded-xl bg-info-bg px-4 py-3 text-[15px] text-info-ink">
          Gratuit pendant la phase de lancement, sans engagement. Les tarifs seront annoncés au moins un mois à l&apos;avance.
        </p>
      </section>

      <section aria-labelledby="titre-publics" className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <h2 id="titre-publics" className="sr-only">Pour qui</h2>
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-6">
          <h3 className="text-xl font-bold text-heading">Pour les cabinets comptables</h3>
          <ul className="flex flex-col gap-2 text-[15px] leading-[22px]">
            {CABINET.map((t) => (
              <li key={t} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-action" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-6">
          <h3 className="text-xl font-bold text-heading">Pour les entreprises</h3>
          <ul className="flex flex-col gap-2 text-[15px] leading-[22px]">
            {ENTREPRISE.map((t) => (
              <li key={t} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-action" />
                {t}
              </li>
            ))}
          </ul>
          <p className="text-[13px] leading-[19px] text-muted">
            Pas encore de comptable ? Marly range déjà vos pièces ; le jour où vous en choisissez un, il les reprend telles
            quelles.
          </p>
        </div>
      </section>

      <section aria-labelledby="titre-confiance" className="flex flex-col gap-4">
        <h2 id="titre-confiance" className="text-2xl font-bold text-heading">Vos données sont protégées</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {CONFIANCE.map((c) => (
            <div key={c.titre} className="flex flex-col gap-1 rounded-2xl bg-sunken p-5">
              <strong>{c.titre}</strong>
              <span className="text-sm text-muted">{c.texte}</span>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">
          Détails dans notre <Link href="/confidentialite" className="text-link underline">politique de confidentialité</Link>,
          conforme à la loi n° 2024/017 du 23 décembre 2024 sur la protection des données à caractère personnel.
        </p>
      </section>

      <section className="flex flex-col items-start gap-3 rounded-2xl bg-nav p-8 text-white">
        <h2 className="text-2xl font-bold">Déjà invité par votre cabinet ?</h2>
        <p className="text-[15px] leading-[22px] text-nav-ink">
          Ouvrez le lien d&apos;invitation envoyé par votre cabinet pour créer votre accès, puis connectez-vous.
        </p>
        <Link href="/connexion" className="flex h-11 items-center rounded-xl bg-white px-5 font-bold text-brand-900">
          Se connecter
        </Link>
      </section>
    </CadrePublic>
  );
}