"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { formatMontant } from "@/lib/format";
import { lireTousLesSms } from "@/lib/mobile-money";
import { importerReleve, type ResultatImportReleve } from "../actions";

const CHAMP_CLASSE = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-[15px] text-ink";
const ETIQUETTE = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

const jjmmaaaa = (iso: string) => iso.split("-").reverse().join("/");

function operateurDe(texte: string): string {
  if (/momo|mtn/i.test(texte)) return "MTN MoMo";
  if (/orange|max ?it|\bMP\d{6}\./i.test(texte)) return "Orange Money";
  return "";
}

export function ImportSms({ dossierId }: { dossierId: string }) {
  const [texte, setTexte] = useState("");
  const [inverses, setInverses] = useState<Set<string>>(new Set());
  const [compte, setCompte] = useState("552");
  const [operateur, setOperateur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatImportReleve | null>(null);
  const [enCours, demarrer] = useTransition();

  const { operations, ignores } = lireTousLesSms(texte);
  const lues = operations.map((o) => (inverses.has(o.cle) ? { ...o, montant: -o.montant } : o));
  // Chaque frais devient une ligne à part, pour être passé en frais bancaires (631)
  const lignes = lues.flatMap((o) => [
    { date: o.date, libelle: o.libelle, montant: o.montant },
    ...(o.frais > 0
      ? [{ date: o.date, libelle: `Frais Mobile Money${o.reference ? ` · Id ${o.reference}` : ""}`, montant: -o.frais }]
      : []),
  ]);
  const entrees = lignes.filter((l) => l.montant > 0).reduce((s, l) => s + l.montant, 0);
  const sorties = lignes.filter((l) => l.montant < 0).reduce((s, l) => s - l.montant, 0);
  const avecSolde = lues.filter((o) => o.solde !== null);
  const soldeFinal = avecSolde.length > 0 ? avecSolde[avecSolde.length - 1].solde : null;
  const nomOperateur = operateur ?? operateurDe(texte);
  const compteValide = /^5[25]\d{0,8}$/.test(compte);
  const aVerifier = lues.filter((o) => !o.sensSur).length;

  function basculer(cle: string) {
    const suivant = new Set(inverses);
    if (suivant.has(cle)) suivant.delete(cle);
    else suivant.add(cle);
    setInverses(suivant);
  }

  function importer() {
    demarrer(async () => {
      const r = await importerReleve(dossierId, {
        compte,
        ...(nomOperateur.trim() ? { banque: nomOperateur.trim() } : {}),
        nomFichier: "SMS et reçus Mobile Money",
        ...(soldeFinal !== null ? { soldeFinal } : {}),
        lignes,
      });
      setResultat(r);
    });
  }

  if (resultat && !resultat.erreur && resultat.id) {
    return (
      <section role="status" className="flex flex-col gap-3 rounded-2xl bg-success-bg p-5 text-success-ink">
        <h2 className="text-lg font-bold">Opérations Mobile Money importées.</h2>
        <p className="text-sm">
          {resultat.importees} ligne{(resultat.importees ?? 0) > 1 ? "s" : ""} importée{(resultat.importees ?? 0) > 1 ? "s" : ""}
          {resultat.doublons ? `, ${resultat.doublons} déjà présente${resultat.doublons > 1 ? "s" : ""} ignorée${resultat.doublons > 1 ? "s" : ""}` : ""}.{" "}
          {resultat.rapprochees
            ? `${resultat.rapprochees} retrouvée${resultat.rapprochees > 1 ? "s" : ""} dans la comptabilité.`
            : "Aucune écriture correspondante pour l'instant dans la comptabilité."}
        </p>
        <Link
          href={`/dossiers/${dossierId}/banque/${resultat.id}`}
          className="inline-flex h-11 items-center self-start rounded-xl bg-action px-[18px] text-[15px] font-bold text-white hover:bg-action-hover"
        >
          Traiter les opérations
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-bold">1. Les SMS ou les reçus</h2>
        <p className="text-sm text-muted">
          Copie les SMS de MTN MoMo ou d&apos;Orange Money (ou le texte des reçus PDF) et colle-les ici, autant que tu veux à la
          fois. Les messages publicitaires sont écartés et un même SMS collé deux fois n&apos;est compté qu&apos;une fois.
        </p>
        <label className={ETIQUETTE}>
          SMS et reçus collés
          <textarea
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value);
              setResultat(null);
            }}
            rows={8}
            spellCheck={false}
            placeholder={"Transfert de 1000 FCFA effectue avec succes a … le 2026-11-28 16:48:29. FRAIS 6 FCFA. transaction Id: … Nouveau solde est: 799 FCFA."}
            className="rounded-xl border border-line-strong bg-surface p-3 font-mono text-[13px] text-ink"
          />
        </label>
      </section>

      {texte.trim() !== "" && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-lg font-bold">2. Vérification</h2>
          <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-neutral-bg p-4 text-sm tabular-nums text-neutral-ink">
            <span>
              <strong>{lues.length}</strong> opération{lues.length > 1 ? "s" : ""} lue{lues.length > 1 ? "s" : ""}
            </span>
            <span>Entrées {formatMontant(entrees)}</span>
            <span>Sorties et frais {formatMontant(sorties)}</span>
            {ignores > 0 && (
              <span>
                {ignores} message{ignores > 1 ? "s" : ""} sans opération écarté{ignores > 1 ? "s" : ""}
              </span>
            )}
          </div>
          {aVerifier > 0 && (
            <p className="text-sm text-warning-ink">
              {aVerifier} opération{aVerifier > 1 ? "s" : ""} au sens incertain, comptée{aVerifier > 1 ? "s" : ""} en sortie :
              vérifie et clique sur « Inverser » si l&apos;argent est entré.
            </p>
          )}
          {lues.length > 0 && (
            <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-surface text-left text-muted">
                  <tr>
                    <th className="px-2 py-2 font-medium">Date</th>
                    <th className="px-2 py-2 font-medium">Opération</th>
                    <th className="px-2 py-2 text-right font-medium">Sortie</th>
                    <th className="px-2 py-2 text-right font-medium">Entrée</th>
                    <th className="px-2 py-2 text-right font-medium">Frais</th>
                    <th className="px-2 py-2 font-medium">
                      <span className="sr-only">Sens</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lues.map((o) => (
                    <tr key={o.cle} className={`border-t border-line ${o.sensSur ? "" : "bg-warning-bg"}`}>
                      <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                        {jjmmaaaa(o.date)} {o.heure}
                      </td>
                      <td className="px-2 py-1.5">{o.libelle}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{o.montant < 0 ? formatMontant(-o.montant) : ""}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{o.montant > 0 ? formatMontant(o.montant) : ""}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{o.frais ? formatMontant(o.frais) : ""}</td>
                      <td className="px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => basculer(o.cle)}
                          className="text-[13px] text-link underline underline-offset-[3px]"
                        >
                          Inverser
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={ETIQUETTE}>
              Compte de trésorerie
              <input
                value={compte}
                onChange={(e) => setCompte(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={`${CHAMP_CLASSE} ${compteValide ? "" : "border-danger-ink"}`}
              />
            </label>
            <label className={ETIQUETTE}>
              Opérateur
              <input
                value={nomOperateur}
                onChange={(e) => setOperateur(e.target.value)}
                maxLength={80}
                placeholder="MTN MoMo, Orange Money…"
                className={CHAMP_CLASSE}
              />
            </label>
            <div className={ETIQUETTE}>
              Solde après la dernière opération
              <span className="flex h-12 items-center text-[15px] tabular-nums text-ink">
                {soldeFinal === null ? "non indiqué dans les messages" : `${formatMontant(soldeFinal)} FCFA`}
              </span>
            </div>
          </div>
          <p className="text-[13px] text-muted">
            552 : monnaie électronique. Les frais deviennent des lignes à part, proposées en frais bancaires (631). Les numéros de
            téléphone ne sont pas conservés.
          </p>
          {resultat?.erreur && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              {resultat.erreur}
            </p>
          )}
          <button
            type="button"
            disabled={enCours || lignes.length === 0 || !compteValide || lignes.length > 2000}
            onClick={importer}
            className="flex h-[52px] w-full items-center justify-center rounded-xl bg-action text-base font-bold text-white hover:bg-action-hover disabled:opacity-60"
          >
            {enCours
              ? "Import en cours…"
              : lignes.length === 0
                ? "Aucune opération reconnue"
                : `Importer ${lignes.length} ligne${lignes.length > 1 ? "s" : ""}`}
          </button>
        </section>
      )}
    </div>
  );
}