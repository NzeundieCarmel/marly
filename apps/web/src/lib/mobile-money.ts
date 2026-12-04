// Lecture des SMS et reçus Mobile Money (MTN MoMo, Orange Money) collés par le cabinet

export interface OperationSms {
  cle: string;
  date: string;
  heure: string;
  libelle: string;
  montant: number;
  frais: number;
  solde: number | null;
  sensSur: boolean;
  reference: string | null;
}

const MONTANT = String.raw`(\d[\d\s\u00a0\u202f.,]*)\s*(?:FCFA|F\s?CFA|XAF|F\b)`;

function nombreSms(texte: string): number {
  const s = texte.replace(/[\s\u00a0\u202f]/g, "");
  // 1.000 ou 1,000 : séparateurs de milliers ; 1000,50 : décimales
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  return Math.round(Number(s.replace(",", ".")));
}

function lireDateSms(t: string): { date: string; heure: string } | null {
  let r = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(t);
  if (r) return { date: `${r[1]}-${r[2]}-${r[3]}`, heure: `${r[4]}:${r[5]}` };
  r = /(\d{2})\/(\d{2})\/(\d{4})(?:\D{0,4}(\d{2})[:h](\d{2}))?/.exec(t);
  if (r) {
    const h = /(\d{2})[:h](\d{2})\s*\|\s*\d{2}\/\d{2}\/\d{4}/.exec(t);
    const heure = r[4] ? `${r[4]}:${r[5]}` : h ? `${h[1]}:${h[2]}` : "00:00";
    return { date: `${r[3]}-${r[2]}-${r[1]}`, heure };
  }
  return null;
}

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Découpe le texte collé en messages : lignes vides, ou début d'une nouvelle opération
export function decouperSms(texte: string): string[] {
  const debuts =
    /(?=\b(?:Transfert de|Vous avez re[çc]u|Retrait de|Retrait effectu|Paiement de|Paiement effectu|D[ée]p[ôo]t de|Votre (?:transfert|paiement|retrait|d[ée]p[ôo]t)|Re[çc]u de transaction|You have received|Transfer of)\b)/i;
  return texte
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .flatMap((bloc) => bloc.split(debuts))
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 0);
}

export function lireSms(message: string): OperationSms | null {
  const t = message;
  const plat = sansAccents(t).toLowerCase();
  const quand = lireDateSms(t);
  if (!quand) return null;

  // Montant de l'opération : « Transfert de 1000 FCFA », « Montant 9000 FCFA », sinon le premier montant
  const montant =
    new RegExp(String.raw`(?:transfert|retrait|paiement|d[ée]p[ôo]t|re[çc]u|montant)\s*(?:de|:)?\s*${MONTANT}`, "i").exec(t) ??
    new RegExp(MONTANT, "i").exec(t);
  if (!montant) return null;
  const valeur = nombreSms(montant[1]);
  if (!Number.isFinite(valeur) || valeur <= 0) return null;

  const frais = new RegExp(String.raw`frais\s*:?\s*${MONTANT}`, "i").exec(t);
  const solde = new RegExp(String.raw`solde\s*(?:est|disponible)?\s*:?\s*(-?)${MONTANT}`, "i").exec(t);
  const ref =
    /(?:transaction\s*id|id\s*(?:de\s*)?(?:la\s*)?transaction|txn\s*id|trans\.?\s*id)\s*:?\s*([A-Z0-9][A-Z0-9.]{4,40})/i.exec(t);

  // Sens : une entrée d'argent se reconnaît à « reçu », « dépôt », « crédité »
  const entree = /(avez recu|recu un|recu de \d|received|depot|credite|remboursement|cash in)/.test(plat);
  const sortie = /(transfert|retrait|paiement|envoye|achat|debite|cash out|facture)/.test(plat);
  const sens = entree ? 1 : -1;

  // Type et tiers, sans les numéros de téléphone
  const type =
    /paiement marchand/.test(plat) ? "Paiement marchand"
    : /retrait/.test(plat) ? "Retrait"
    : /paiement/.test(plat) ? "Paiement"
    : entree && /depot/.test(plat) ? "Dépôt"
    : entree ? "Argent reçu"
    : /transfert/.test(plat) ? "Transfert envoyé"
    : "Opération Mobile Money";
  const tiers = /(?:\ba|\bà|\bde|\bvers|\bpar)\s+([A-ZÀ-Ü][A-ZÀ-Ü' .-]{2,60}?)\s*\(/.exec(t);
  const nomTiers = tiers && !/FCFA/i.test(tiers[1]) ? tiers[1].trim() : null;
  const reference = ref ? ref[1].replace(/\.+$/, "") : null;
  // Les numéros de téléphone ne sont pas conservés : seuls les deux derniers chiffres restent
  const libelle =
    [type, nomTiers].filter(Boolean).join(" · ").replace(/\b\d{8,}\b/g, (n) => `…${n.slice(-2)}`) +
    (reference ? ` · Id ${reference}` : "");

  return {
    cle: reference ?? `${quand.date} ${quand.heure} ${valeur}`,
    date: quand.date,
    heure: quand.heure,
    libelle: libelle.slice(0, 200),
    montant: sens * valeur,
    frais: frais ? nombreSms(frais[1]) : 0,
    solde: solde ? (solde[1] === "-" ? -1 : 1) * nombreSms(solde[2]) : null,
    sensSur: entree || sortie,
    reference,
  };
}

export function lireTousLesSms(texte: string): { operations: OperationSms[]; ignores: number } {
  const vues = new Set<string>();
  const operations: OperationSms[] = [];
  let ignores = 0;
  for (const m of decouperSms(texte)) {
    const o = lireSms(m);
    if (!o) {
      ignores += 1;
      continue;
    }
    if (vues.has(o.cle)) continue;
    vues.add(o.cle);
    operations.push(o);
  }
  operations.sort((a, b) => `${a.date} ${a.heure}`.localeCompare(`${b.date} ${b.heure}`));
  return { operations, ignores };
}