// Durées du cabinet : saisies en « 1h30 », « 1,5 », « 45 min » ; affichées en « 1 h 30 »

export const TACHES: { valeur: string; libelle: string }[] = [
  { valeur: "SAISIE", libelle: "Saisie et pièces" },
  { valeur: "REVISION", libelle: "Révision et clôture" },
  { valeur: "PAIE", libelle: "Paie" },
  { valeur: "FISCAL", libelle: "Déclarations fiscales" },
  { valeur: "CONSEIL", libelle: "Conseil et rendez-vous" },
  { valeur: "AUTRE", libelle: "Autre" },
];

export function libelleTache(valeur: string): string {
  return TACHES.find((t) => t.valeur === valeur)?.libelle ?? valeur;
}

// Nombre de minutes, ou NaN si la durée est illisible
export function lireDuree(texte: string): number {
  const s = texte.trim().toLowerCase().replace(/\s+/g, "");
  let r = /^(\d{1,2})h(\d{1,2})?(min|mn)?$/.exec(s);
  if (r) return Number(r[1]) * 60 + Number(r[2] ?? 0);
  r = /^(\d{1,3})(min|mn|m)$/.exec(s);
  if (r) return Number(r[1]);
  r = /^(\d{1,2})([.,](\d{1,2}))?$/.exec(s);
  if (r) return Math.round(Number(`${r[1]}.${r[3] ?? "0"}`) * 60);
  return Number.NaN;
}

export function formatDuree(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}