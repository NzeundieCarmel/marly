import { notFound, redirect } from "next/navigation";
import { lireJeton } from "./session";

export type Regime = "REEL" | "IGS";
export type RoleMarly = "RESPONSABLE" | "COMPTABLE" | "PME" | "ADMIN";
export type StatutPiece = "EN_ATTENTE" | "RECUE" | "A_COMPLETER" | "TRAITEE" | "REMPLACEE";
export type StatutDemande = "OUVERTE" | "SATISFAITE" | "ANNULEE";

export interface ResumeDossier {
  id: string;
  raisonSociale: string;
  regime: Regime;
  piecesRecues: number;
  aValider: number;
  aCompleter: number;
  demandesOuvertes: number;
}

export interface Profil {
  id: string;
  nom: string;
  email: string | null;
  role: RoleMarly;
  cabinet: string;
  autonome: boolean;
  dossier: { id: string; raisonSociale: string } | null;
}

export interface Piece {
  id: string;
  date: string;
  montantTtc: number;
  fournisseur: string | null;
  categorie: string;
  statut: StatutPiece;
  fichier: string | null;
  factureId: string | null;
  empreinte: string | null;
  creeLe: string;
  numero: string | null;
  montantHt: number | null;
  tva: number | null;
  niuTiers: string | null;
  luAuto: boolean;
}

export interface Demande {
  id: string;
  dossierId: string;
  description: string;
  echeance: string;
  statut: StatutDemande;
  pieceId: string | null;
  reponseId: string | null;
  creeLe: string;
  satisfaiteLe: string | null;
  periode?: string | null;
  relanceLe?: string | null;
}

export interface LigneEcriture {
  compte: string;
  libelle: string;
  tiers: string | null;
  debit: number;
  credit: number;
}

export interface DetailPiece {
  piece: {
    id: string;
    date: string;
    montantTtc: number;
    fournisseur: string | null;
    categorie: string;
    statut: StatutPiece;
    journal: string | null;
    valideLe: string | null;
    aUnFichier: boolean;
    factureId: string | null;
    empreinte: string | null;
    recueLe: string;
  };
  dossier: { id: string; raisonSociale: string; regime: Regime; tauxTva: number; niu: string | null };
  ecriture: {
    journal: string;
    proposee: boolean;
    lignes: LigneEcriture[];
    souvenir?: { compte: string; fois: number; source: "dossier" | "cabinet" } | null;
  };
}

export const API_URL = process.env.API_URL ?? "http://127.0.0.1:4001/api/v1";

async function appelerApi<T>(chemin: string): Promise<T> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }

  const reponse = await fetch(`${API_URL}${chemin}`, {
    headers: { Authorization: `Bearer ${jeton}` },
    cache: "no-store",
  });

  // Jeton expiré ou invalide : retour à l'écran de connexion avec un message
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  // Page réservée au cabinet ouverte par une PME : retour à son écran
  if (reponse.status === 403) {
    redirect("/envoyer");
  }
  if (reponse.status === 404) {
    notFound();
  }
  if (!reponse.ok) {
    throw new Error(`L'API a répondu ${reponse.status}`);
  }
  return (await reponse.json()) as T;
}

export function listerDossiers(): Promise<ResumeDossier[]> {
  return appelerApi<ResumeDossier[]>("/dossiers");
}

export function lireProfil(): Promise<Profil> {
  return appelerApi<Profil>("/auth/moi");
}

export function listerPieces(dossierId: string): Promise<Piece[]> {
  return appelerApi<Piece[]>(`/dossiers/${encodeURIComponent(dossierId)}/pieces`);
}

export function lirePiece(pieceId: string): Promise<DetailPiece> {
  return appelerApi<DetailPiece>(`/pieces/${encodeURIComponent(pieceId)}`);
}

export function listerDemandes(dossierId: string): Promise<Demande[]> {
  return appelerApi<Demande[]>(`/dossiers/${encodeURIComponent(dossierId)}/demandes`);
}

export interface PieceAttendue {
  id: string;
  description: string;
  creeLe: string;
}

export function listerPiecesAttendues(dossierId: string): Promise<PieceAttendue[]> {
  return appelerApi<PieceAttendue[]>(`/dossiers/${encodeURIComponent(dossierId)}/pieces-attendues`);
}


export interface ApercuExport {
  nbPieces: number;
  nbLignes: number;
  totalDebit: number;
  totalCredit: number;
  du: string | null;
  au: string | null;
}

export interface LotExport {
  id: string;
  creeLe: string;
  creePar: string;
  nbPieces: number;
  nbLignes: number;
  totalDebit: number;
  totalCredit: number;
}

export function lireApercuExport(dossierId: string): Promise<ApercuExport> {
  return appelerApi<ApercuExport>(`/dossiers/${encodeURIComponent(dossierId)}/exports/apercu`);
}

export function listerExports(dossierId: string): Promise<LotExport[]> {
  return appelerApi<LotExport[]>(`/dossiers/${encodeURIComponent(dossierId)}/exports`);
}


export interface FicheDossier {
  id: string;
  raisonSociale: string;
  regime: Regime;
  niu: string | null;
  rccm: string | null;
  tauxTva: number;
  responsableId?: string | null;
}

export function lireDossier(dossierId: string): Promise<FicheDossier> {
  return appelerApi<FicheDossier>(`/dossiers/${encodeURIComponent(dossierId)}`);
}


export interface Membre {
  id: string;
  nom: string;
  email: string | null;
  role: RoleMarly;
}

export interface ResumeInvitation {
  id: string;
  role: RoleMarly;
  nom: string;
  telephone: string | null;
  email: string | null;
  statut: "EN_ATTENTE" | "ACCEPTEE" | "ANNULEE";
  expiree: boolean;
  expireLe: string;
  creeLe: string;
  accepteeLe: string | null;
  dossierId: string | null;
}

export interface Acces {
  membres: Membre[];
  invitations: ResumeInvitation[];
}

// Avec un dossier : le gérant et ses invitations. Sans : l'équipe du cabinet
export function lireAcces(dossierId?: string): Promise<Acces> {
  const filtre = dossierId ? `?dossierId=${encodeURIComponent(dossierId)}` : "";
  return appelerApi<Acces>(`/invitations${filtre}`);
}


export interface LigneTableau {
  id: string;
  raisonSociale: string;
  regime: Regime;
  recues: number;
  demandees: number;
  attendues: number;
  aValider: number;
  aCompleter: number;
  pretesExport: number;
  derniereLe: string | null;
  premiereAValiderId: string | null;
  responsable?: { id: string; nom: string } | null;
}

export interface Activite {
  type: "piece" | "demande" | "acces" | "export";
  le: string;
  titre: string;
  dossierId: string | null;
  dossier: string | null;
}

export interface TableauDeBord {
  stats: {
    recues: number;
    recuesSemaine: number;
    aValider: number;
    dossiersAValider: number;
    demandees: number;
    aReprendre: number;
    exportees: number;
    dernierExport: string | null;
  };
  export: { pieces: number; debit: number; credit: number };
  premiereAValiderId: string | null;
  dossiers: LigneTableau[];
  activite: Activite[];
}

export function lireTableauDeBord(): Promise<TableauDeBord> {
  return appelerApi<TableauDeBord>("/tableau-de-bord");
}

export type Confiance = "APPRISE" | "VENTE" | "A_VERIFIER" | "INCOMPLETE";

export interface PieceATraiter {
  id: string;
  numero: string | null;
  date: string;
  montantTtc: number;
  fournisseur: string | null;
  categorie: string;
  dossier: { id: string; raisonSociale: string };
  journal: string;
  lignes: { compte: string; libelle: string; tiers: string | null; debit: number; credit: number }[];
  souvenir: { compte: string; fois: number; source: "dossier" | "cabinet" } | null;
  confiance: Confiance;
}

// Pièces reçues de tous les dossiers du cabinet, avec l'écriture proposée
export function listerPiecesATraiter(dossierId?: string): Promise<PieceATraiter[]> {
  const filtre = dossierId ? `?dossier=${encodeURIComponent(dossierId)}` : "";
  return appelerApi<PieceATraiter[]>(`/cabinet/pieces${filtre}`);
}

export type Gravite = "BLOQUANT" | "A_REGARDER" | "CONFORME";

export interface Controle {
  code: string;
  cycle: string;
  titre: string;
  resultat: string;
  gravite: Gravite;
  details: string[];
}

export interface Revision {
  annee: number;
  ecritures: number;
  controles: Controle[];
  conformes: number;
  bloquants: number;
  aRegarder: number;
}

export function lireRevision(dossierId: string, annee?: number): Promise<Revision> {
  const filtre = annee ? `?annee=${annee}` : "";
  return appelerApi<Revision>(`/dossiers/${encodeURIComponent(dossierId)}/revision${filtre}`);
}

export interface LigneActif {
  ref: string;
  libelle: string;
  total: boolean;
  brut: number;
  amort: number;
  net: number;
  netN1: number;
}

export interface LigneEtat {
  ref: string;
  libelle: string;
  total: boolean;
  montant: number;
  montantN1: number;
}

export interface Coherence {
  code: string;
  titre: string;
  resultat: string;
  gravite: Gravite;
}

export interface EtatsFinanciers {
  annee: number;
  ecritures: number;
  avecN1: boolean;
  actif: LigneActif[];
  passif: LigneEtat[];
  resultat: LigneEtat[];
  coherences: Coherence[];
}

export function lireEtatsFinanciers(dossierId: string, annee?: number): Promise<EtatsFinanciers> {
  const filtre = annee ? `?annee=${annee}` : "";
  return appelerApi<EtatsFinanciers>(`/dossiers/${encodeURIComponent(dossierId)}/etats-financiers${filtre}`);
}

export type EtatObligation = "DECLAREE" | "PRETE" | "A_COMPLETER" | "A_PREPARER" | "EN_RETARD";
export type TypeObligation = "MENSUELLE" | "CNPS" | "DSF" | "IGS";
export type CentreImpots = "DGE" | "CIME" | "CDI";

export interface DetailMensuel {
  tvaCollectee: number;
  tvaDeductible: number;
  tvaAReverser: number;
  creditTva: number;
  chiffreAffaires: number;
  tauxAcompte: number;
  acompte: number;
}

export interface Obligation {
  cle: string;
  dossierId: string;
  raisonSociale: string;
  regime: Regime;
  centreImpots: CentreImpots;
  tauxAcompte: number;
  type: TypeObligation;
  periode: string;
  libelle: string;
  echeance: string;
  montant: number | null;
  etat: EtatObligation;
  raison: string | null;
  declarationId: string | null;
  declareeLe: string | null;
  detail: DetailMensuel | null;
}

export interface CalendrierFiscal {
  mois: string;
  libelleMois: string;
  aujourdhui: string;
  obligations: Obligation[];
  enRetard: Obligation[];
  resume: {
    total: number;
    declarees: number;
    pretes: number;
    aCompleter: number;
    enRetard: number;
  };
}

export function lireCalendrierFiscal(mois?: string): Promise<CalendrierFiscal> {
  const filtre = mois ? `?mois=${encodeURIComponent(mois)}` : "";
  return appelerApi<CalendrierFiscal>(`/fiscal/calendrier${filtre}`);
}


export interface Comptable {
  id: string;
  nom: string;
  ville: string | null;
}

export type StatutRattachement = "EN_ATTENTE" | "ACCEPTEE" | "REFUSEE" | "ANNULEE";

export interface MonRattachement {
  id: string;
  statut: StatutRattachement;
  cabinet: string;
  message: string | null;
  creeLe: string;
  traiteeLe: string | null;
}

export function listerComptables(): Promise<Comptable[]> {
  return appelerApi<Comptable[]>("/comptables");
}

export async function lireMonRattachement(): Promise<MonRattachement | null> {
  return (await appelerApi<{ demande: MonRattachement | null }>("/rattachements/mien")).demande;
}


export interface RattachementRecu {
  id: string;
  message: string | null;
  creeLe: string;
  dossier: { id: string; raisonSociale: string; regime: Regime; nbPieces: number };
  gerant: { nom: string; email: string | null };
}

export function listerRattachementsRecus(): Promise<RattachementRecu[]> {
  return appelerApi<RattachementRecu[]>("/rattachements");
}


export interface FicheFacturation {
  formeJuridique: string | null;
  adresse: string | null;
  telephone: string | null;
  email: string | null;
  centreImpots: string | null;
  banque: string | null;
  compte: string | null;
  conditionsPaiement: string | null;
  penalitesRetard: string | null;
}

export interface ProfilEmetteur {
  raisonSociale: string;
  regime: Regime;
  tauxTva: number;
  niu: string | null;
  rccm: string | null;
  autonome: boolean;
  fiche: FicheFacturation;
  manquants: string[];
}

export interface ClientFacture {
  id: string;
  nom: string;
  adresse: string | null;
  niu: string | null;
  telephone: string | null;
  email: string | null;
}

export function lireProfilEmetteur(): Promise<ProfilEmetteur> {
  return appelerApi<ProfilEmetteur>("/facturation/profil");
}

export function listerClientsFacture(q?: string): Promise<ClientFacture[]> {
  const filtre = q ? `?q=${encodeURIComponent(q)}` : "";
  return appelerApi<ClientFacture[]>(`/facturation/clients${filtre}`);
}

export function lireClientFacture(id: string): Promise<ClientFacture> {
  return appelerApi<ClientFacture>(`/facturation/clients/${encodeURIComponent(id)}`);
}


export type TypeFacture = "FACTURE" | "AVOIR";
export type StatutFacture = "BROUILLON" | "EMISE" | "ANNULEE";

export interface FactureResume {
  id: string;
  type: TypeFacture;
  statut: StatutFacture;
  numero: string | null;
  client: string;
  dateEmission: string | null;
  totalTtc: number;
  netAPayer: number;
  creeLe: string;
}

export interface FactureDetail extends FactureResume {
  clientId: string;
  clientDetail: { nom: string; adresse: string | null; niu: string | null; telephone: string | null; email: string | null };
  dateEcheance: string | null;
  regime: Regime;
  tauxTva: number;
  tauxRetenue: number;
  totalHt: number;
  totalTva: number;
  retenue: number;
  lignes: { articleId?: string | null; designation: string; detail: string | null; quantite: number; prixUnitaire: number; totalHt: number }[];
  factureOrigine: { id: string; numero: string | null } | null;
  avoir: { id: string; numero: string | null } | null;
  jetonPartage: string | null;
  emetteur: EmetteurFige | null;
}


export function listerFactures(): Promise<FactureResume[]> {
  return appelerApi<FactureResume[]>("/facturation/factures");
}

export function lireFacture(id: string): Promise<FactureDetail> {
  return appelerApi<FactureDetail>(`/facturation/factures/${encodeURIComponent(id)}`);
}


export interface EmetteurFige {
  raisonSociale: string;
  niu: string | null;
  rccm: string | null;
  regime: Regime;
  formeJuridique: string | null;
  adresse: string | null;
  telephone: string | null;
  email: string | null;
  centreImpots: string | null;
  banque: string | null;
  compte: string | null;
  conditionsPaiement: string | null;
  penalitesRetard: string | null;
}

export interface FactureDocument {
  type: TypeFacture;
  statut: StatutFacture;
  numero: string | null;
  dateEmission: string | null;
  dateEcheance: string | null;
  regime: Regime;
  tauxTva: number;
  tauxRetenue: number;
  totalHt: number;
  totalTva: number;
  totalTtc: number;
  retenue: number;
  netAPayer: number;
  client: FactureDetail["clientDetail"];
  emetteur: EmetteurFige | null;
  lignes: FactureDetail["lignes"];
  factureOrigine: { numero: string | null } | null;
  avoir: { numero: string | null } | null;
}

// Lecture sans session, pour le lien public envoyé au client
export async function lireFacturePublique(jeton: string): Promise<FactureDocument | null> {
  try {
    const reponse = await fetch(`${API_URL}/public/factures/${encodeURIComponent(jeton)}`, { cache: "no-store" });
    if (!reponse.ok) return null;
    return (await reponse.json()) as FactureDocument;
  } catch {
    return null;
  }
}
 

// Le document d'une vente émise avec Marly, pour le cabinet qui valide la pièce
export function lireFactureDePiece(pieceId: string): Promise<FactureDocument> {
  return appelerApi<FactureDocument>(`/pieces/${encodeURIComponent(pieceId)}/facture`);
}
export type EtatPaiement = "PAYEE" | "PARTIELLE" | "EN_RETARD" | "A_PAYER";
export type ModeReglement = "ESPECES" | "VIREMENT" | "MTN_MOMO" | "ORANGE_MONEY" | "CHEQUE" | "AUTRE";

export interface Reglement {
  id: string;
  date: string;
  montant: number;
  mode: ModeReglement;
  reference: string | null;
}

export interface Paiement {
  factureId: string;
  netAPayer: number;
  montantRegle: number;
  reste: number;
  etat: EtatPaiement | null;
  dateEcheance: string | null;
  derniereRelanceLe: string | null;
  reglements: Reglement[];
}

export interface ResumePaiement {
  factureId: string;
  etat: EtatPaiement | null;
  reste: number;
}

export function lirePaiement(factureId: string): Promise<Paiement> {
  return appelerApi<Paiement>(`/facturation/factures/${encodeURIComponent(factureId)}/paiement`);
}

export function listerPaiements(): Promise<ResumePaiement[]> {
  return appelerApi<ResumePaiement[]>("/facturation/paiements");
}
export interface EntreeJournal {
  id: string;
  creeLe: string;
  nomUtilisateur: string;
  role: RoleMarly;
  action: string;
  cible: string | null;
  ip: string | null;
  dossierId: string | null;
  dossier: string | null;
}

export function lireJournal(dossierId?: string): Promise<EntreeJournal[]> {
  const filtre = dossierId ? `?dossierId=${encodeURIComponent(dossierId)}` : "";
  return appelerApi<EntreeJournal[]>(`/journal${filtre}`);
}
// Comptabilité générale du dossier : plan, balance, journaux, grand livre
export interface CompteDuPlan {
  numero: string;
  intitule: string;
  perso: boolean;
}

export interface LigneBalance {
  compte: string;
  intitule: string;
  debit: number;
  credit: number;
  soldeDebiteur: number;
  soldeCrediteur: number;
}

export interface Balance {
  lignes: LigneBalance[];
  totalDebit: number;
  totalCredit: number;
  equilibree: boolean;
}

export interface EcritureJournal {
  id: string;
  journal: string;
  numero: number;
  date: string;
  libelle: string;
  origine: "PIECE" | "CAISSE" | "STOCK" | "MANUELLE" | "ACHAT";
  mouvements: { compte: string; intitule: string; libelle: string; tiers: string | null; debit: number; credit: number }[];
}

export interface GrandLivreCompte {
  compte: string;
  intitule: string;
  soldeInitial: number;
  lignes: {
    date: string;
    journal: string;
    numero: number;
    compte: string;
    libelle: string;
    tiers: string | null;
    debit: number;
    credit: number;
    solde: number;
  }[];
  totalDebit: number;
  totalCredit: number;
  soldeFinal: number;
}

function cheminCompta(dossierId: string, suite: string): string {
  return `/dossiers/${encodeURIComponent(dossierId)}/comptabilite/${suite}`;
}

export function lirePlanComptable(dossierId: string): Promise<CompteDuPlan[]> {
  return appelerApi<CompteDuPlan[]>(cheminCompta(dossierId, "plan"));
}

export function lireBalance(dossierId: string, du?: string, au?: string): Promise<Balance> {
  const p = new URLSearchParams();
  if (du) p.set("du", du);
  if (au) p.set("au", au);
  const q = p.toString();
  return appelerApi<Balance>(cheminCompta(dossierId, `balance${q ? `?${q}` : ""}`));
}

export function lireJournalComptable(dossierId: string, journal?: string): Promise<EcritureJournal[]> {
  const q = journal ? `?journal=${encodeURIComponent(journal)}` : "";
  return appelerApi<EcritureJournal[]>(cheminCompta(dossierId, `journal${q}`));
}

export function lireGrandLivre(dossierId: string, compte: string): Promise<GrandLivreCompte> {
  return appelerApi<GrandLivreCompte>(cheminCompta(dossierId, `grand-livre?compte=${encodeURIComponent(compte)}`));
}
// Stock : articles, mouvements et valeur au coût moyen pondéré
export type EtatStock = "EN_STOCK" | "STOCK_BAS" | "RUPTURE" | "SANS_SUIVI";

export interface Article {
  id: string;
  reference: string;
  nom: string;
  categorie: string | null;
  unite: string;
  prixVente: number;
  tauxTva: number;
  suiviStock: boolean;
  seuilAlerte: number;
  quantite: number;
  valeurStock: number;
  coutMoyen: number;
  actif: boolean;
  etat: EtatStock;
}

export interface MouvementStock {
  id: string;
  type: "ENTREE" | "SORTIE" | "INVENTAIRE";
  date: string;
  quantite: number;
  coutUnitaire: number;
  valeur: number;
  quantiteApres: number;
  valeurApres: number;
  motif: string;
  origine: string | null;
}

export interface FicheArticle extends Article {
  mouvements: MouvementStock[];
}

export interface ResumeStock {
  articles: number;
  valeur: number;
  ruptures: number;
  stockBas: number;
}

function cheminStock(dossierId: string, suite: string): string {
  return `/dossiers/${encodeURIComponent(dossierId)}/stock/${suite}`;
}

export function listerArticles(dossierId: string, recherche?: string, alerte?: boolean): Promise<Article[]> {
  const params = new URLSearchParams();
  if (recherche) params.set("recherche", recherche);
  if (alerte) params.set("alerte", "1");
  const q = params.toString();
  return appelerApi<Article[]>(cheminStock(dossierId, `articles${q ? `?${q}` : ""}`));
}

export function lireArticle(dossierId: string, id: string): Promise<FicheArticle> {
  return appelerApi<FicheArticle>(cheminStock(dossierId, `articles/${encodeURIComponent(id)}`));
}

export function lireResumeStock(dossierId: string): Promise<ResumeStock> {
  return appelerApi<ResumeStock>(cheminStock(dossierId, "resume"));
}
// Caisse : sessions (journée de caisse) et tickets
export type ModeCaisse = "ESPECES" | "MTN_MOMO" | "ORANGE_MONEY";

export interface SessionCaisse {
  id: string;
  ouverteLe: string;
  ouverteParNom?: string | null;
  fondInitial: number;
  ventes: number;
  totalTtc: number;
  parMode: Record<ModeCaisse, number>;
  especesAttendues: number;
}

export interface VenteCaisseResume {
  id: string;
  numero: number;
  date: string;
  totalTtc: number;
  mode: ModeCaisse;
}

export interface TicketCaisse {
  id: string;
  numero: number;
  annee: number;
  date: string;
  totalHt: number;
  totalTva: number;
  totalTtc: number;
  mode: ModeCaisse;
  montantRecu: number | null;
  monnaie: number | null;
  lignes: { articleId: string; nom: string; quantite: number; prixUnitaire: number; tauxTva: number; totalTtc: number }[];
}

function cheminCaisse(dossierId: string, suite: string): string {
  return `/dossiers/${encodeURIComponent(dossierId)}/caisse/${suite}`;
}

export function lireSessionCaisse(
  dossierId: string,
): Promise<{ session: SessionCaisse | null; dernierNom?: string | null }> {
  return appelerApi<{ session: SessionCaisse | null; dernierNom?: string | null }>(cheminCaisse(dossierId, "session"));
}

export function listerVentesCaisse(dossierId: string): Promise<VenteCaisseResume[]> {
  return appelerApi<VenteCaisseResume[]>(cheminCaisse(dossierId, "ventes"));
}

export function lireTicket(dossierId: string, id: string): Promise<TicketCaisse> {
  return appelerApi<TicketCaisse>(cheminCaisse(dossierId, `ventes/${encodeURIComponent(id)}`));
}
// Achats de marchandises : entrée en stock et écriture au grand livre
export type PaiementAchat = "A_CREDIT" | "ESPECES" | "MTN_MOMO" | "ORANGE_MONEY" | "VIREMENT";

export interface AchatResume {
  id: string;
  numero: number;
  date: string;
  fournisseur: string;
  totalTtc: number;
  paiement: PaiementAchat;
  statut: "VALIDE" | "ANNULE";
  montantRegle: number;
}

export interface Achat extends AchatResume {
  annee: number;
  referenceFournisseur: string | null;
  avecTva: boolean;
  totalHt: number;
  totalTva: number;
  annuleLe: string | null;
  reste: number;
  reglements: { id: string; date: string; montant: number; mode: PaiementAchat }[];
  lignes: { articleId: string; nom: string; quantite: number; coutUnitaire: number; totalHt: number }[];
}

export function listerAchats(dossierId: string): Promise<AchatResume[]> {
  return appelerApi<AchatResume[]>(`/dossiers/${encodeURIComponent(dossierId)}/achats`);
}

export function lireAchat(dossierId: string, id: string): Promise<Achat> {
  return appelerApi<Achat>(`/dossiers/${encodeURIComponent(dossierId)}/achats/${encodeURIComponent(id)}`);
}

// Devis : proposés au client, puis transformés en brouillon de facture
export type StatutDevis = "EN_COURS" | "ACCEPTE" | "REFUSE" | "TRANSFORME";

export interface DevisResume {
  id: string;
  numero: string;
  statut: StatutDevis;
  client: string;
  dateDevis: string;
  totalTtc: number;
  factureId: string | null;
}

export interface DevisDetail {
  id: string;
  numero: string;
  statut: StatutDevis;
  clientId: string;
  client: ClientFacture;
  dateDevis: string;
  validiteJours: number;
  finValidite: string;
  note: string | null;
  regime: Regime;
  tauxTva: number;
  totalHt: number;
  totalTva: number;
  totalTtc: number;
  factureId: string | null;
  lignes: { articleId: string | null; designation: string; detail: string | null; quantite: number; prixUnitaire: number; totalHt: number }[];
}

export function listerDevis(): Promise<DevisResume[]> {
  return appelerApi<DevisResume[]>("/facturation/devis");
}

export function lireDevis(id: string): Promise<DevisDetail> {
  return appelerApi<DevisDetail>(`/facturation/devis/${encodeURIComponent(id)}`);
}
// Accueil du gérant : les chiffres du jour et ce qui demande son attention
export interface Pilotage {
  autonome: boolean;
  caisseOuverte: boolean;
  ventesJour: { caisse: number; tickets: number; factures: number; nombreFactures: number };
  ventesMois: number;
  aEncaisser: number;
  enRetard: number;
  facturesEnRetard: number;
  aPayer: number;
  tresorerie: { caisse: number; banque: number; mobileMoney: number } | null;
  stock: {
    valeur: number;
    ruptures: number;
    stockBas: number;
    alertes: { id: string; nom: string; unite: string; quantite: number; seuilAlerte: number; etat: "RUPTURE" | "STOCK_BAS" }[];
  };
  piecesAComptabiliser: number;
  dernieresVentes: { id: string; numero: number; date: string; totalTtc: number; mode: ModeCaisse }[];
}

export function lirePilotage(dossierId: string): Promise<Pilotage> {
  return appelerApi<Pilotage>(`/dossiers/${encodeURIComponent(dossierId)}/pilotage`);
}

// Honoraires du cabinet : lettres de mission, factures aux clients et encaissements
export type Periodicite = "MENSUELLE" | "TRIMESTRIELLE" | "ANNUELLE";
export type EtatHonoraires = "PAYEE" | "PARTIELLE" | "EN_RETARD" | "A_PAYER" | "ANNULEE";

export interface LettreMission {
  montantHt: number;
  periodicite: Periodicite;
  avecTva: boolean;
  missions: string | null;
  dateDebut: string;
  actif: boolean;
}

export interface FactureHonorairesResume {
  id: string;
  numero: string;
  dossierId: string;
  client: string;
  periode: string;
  libelle: string;
  totalTtc: number;
  montantRegle: number;
  reste: number;
  etat: EtatHonoraires;
  dateEmission: string;
  dateEcheance: string;
}

export interface FactureHonorairesDetail extends FactureHonorairesResume {
  montantHt: number;
  tva: number;
  tauxTva: number;
  clientNiu: string | null;
  cabinet: {
    nom: string;
    niu: string | null;
    rccm: string | null;
    ville: string | null;
    adresse: string | null;
    telephone: string | null;
    email: string | null;
    banque: string | null;
    compte: string | null;
  };
  reglements: { id: string; date: string; montant: number; mode: ModeReglement }[];
}

export interface TableauHonoraires {
  aujourdhui: string;
  aFacturer: { dossierId: string; raisonSociale: string; periode: string; libelle: string; montantHt: number; tva: number; totalTtc: number }[];
  clients: {
    dossierId: string;
    raisonSociale: string;
    lettre: { montantHt: number; periodicite: Periodicite; avecTva: boolean } | null;
    du: number;
    enRetard: number;
    factures: number;
  }[];
  factures: FactureHonorairesResume[];
  resume: { aEncaisser: number; enRetard: number; encaisseMois: number; factureMois: number };
}

export function lireHonoraires(): Promise<TableauHonoraires> {
  return appelerApi<TableauHonoraires>("/honoraires");
}

export function lireFactureHonoraires(id: string): Promise<FactureHonorairesDetail> {
  return appelerApi<FactureHonorairesDetail>(`/honoraires/factures/${encodeURIComponent(id)}`);
}

export function lireLettreMission(dossierId: string): Promise<{ lettre: LettreMission | null }> {
  return appelerApi<{ lettre: LettreMission | null }>(`/dossiers/${encodeURIComponent(dossierId)}/lettre-mission`);
}

export interface FicheCabinet {
  nom: string;
  niu: string | null;
  rccm: string | null;
  ville: string | null;
  adresse: string | null;
  telephone: string | null;
  email: string | null;
  banque: string | null;
  compte: string | null;
}

export function lireFicheCabinet(): Promise<FicheCabinet> {
  return appelerApi<FicheCabinet>("/cabinet/fiche");
}

// Pour l'entreprise : les factures d'honoraires de son cabinet
export interface MesHonoraires {
  factures: FactureHonorairesResume[];
  du: number;
  enRetard: number;
}

export function lireMesHonoraires(): Promise<MesHonoraires> {
  return appelerApi<MesHonoraires>("/mes-honoraires");
}

export function lireMonHonoraire(id: string): Promise<FactureHonorairesDetail> {
  return appelerApi<FactureHonorairesDetail>(`/mes-honoraires/${encodeURIComponent(id)}`);
}

// Bilan mensuel préparé par le cabinet pour son client
export interface IndicateursConseil {
  chiffreAffaires: number;
  achats: number;
  margeBrute: number;
  charges: number;
  resultat: number;
  tresorerie: number;
  creancesClients: number;
  dettesFournisseurs: number;
  postes: { libelle: string; montant: number }[];
  ecritures: number;
}

export interface BilanConseil {
  mois: string;
  libelle: string;
  indicateurs: IndicateursConseil;
  precedent: IndicateursConseil;
  points: string[];
}

export interface ConseilCabinet extends BilanConseil {
  raisonSociale: string;
  note: { commentaire: string | null; publieeLe: string | null } | null;
  publications: { periode: string; publieeLe: string }[];
}

export interface MonConseil {
  bilan: (BilanConseil & { commentaire: string | null; publieeLe: string }) | null;
  historique: { periode: string; libelle: string }[];
}

export function lireConseil(dossierId: string, mois?: string): Promise<ConseilCabinet> {
  const filtre = mois ? `?mois=${encodeURIComponent(mois)}` : "";
  return appelerApi<ConseilCabinet>(`/dossiers/${encodeURIComponent(dossierId)}/conseil${filtre}`);
}

export function lireMonConseil(mois?: string): Promise<MonConseil> {
  return appelerApi<MonConseil>(mois ? `/mon-conseil/${encodeURIComponent(mois)}` : "/mon-conseil");
}

// Paie : salariés du client, bulletins mensuels et charges à déclarer
export interface SalariePaie {
  id: string;
  nom: string;
  poste: string | null;
  matricule: string | null;
  numeroCnps: string | null;
  dateEmbauche: string;
  salaireBase: number;
  actif: boolean;
  bulletin: { id: string; brutTotal: number; netAPayer: number } | null;
}

export interface PaieMois {
  mois: string;
  libelle: string;
  raisonSociale: string;
  parametres: { tauxPrestationsFamiliales: number; tauxAccidentsTravail: number };
  salaries: SalariePaie[];
  totaux: { bulletins: number; brut: number; net: number; cnps: number; impots: number; cout: number };
}

export interface CalculPaie {
  salaireBase: number;
  primes: number;
  indemnites: number;
  brutTaxable: number;
  brutTotal: number;
  baseCnps: number;
  salarie: { cnps: number; irpp: number; cac: number; cfc: number; rav: number; tdl: number; total: number };
  employeur: { pension: number; prestationsFamiliales: number; accidentsTravail: number; cfc: number; fne: number; total: number };
  taux: { prestationsFamiliales: number; accidentsTravail: number };
  netImposableAnnuel: number;
  netAPayer: number;
  coutTotal: number;
}

export interface BulletinPaie {
  id: string;
  periode: string;
  libelle: string;
  statut: "VALIDE" | "ANNULE";
  annuleLe: string | null;
  creeLe: string;
  employeur: { raisonSociale: string; niu: string | null };
  salarie: { nom: string; poste: string | null; matricule: string | null; numeroCnps: string | null; dateEmbauche: string };
  calcul: CalculPaie;
}

export function lirePaie(dossierId: string, mois?: string): Promise<PaieMois> {
  const filtre = mois ? `?mois=${encodeURIComponent(mois)}` : "";
  return appelerApi<PaieMois>(`/dossiers/${encodeURIComponent(dossierId)}/paie${filtre}`);
}

export function lireBulletinPaie(dossierId: string, id: string): Promise<BulletinPaie> {
  return appelerApi<BulletinPaie>(`/dossiers/${encodeURIComponent(dossierId)}/paie/bulletins/${encodeURIComponent(id)}`);
}

// Messagerie entre le cabinet et ses clients
export interface MessageDiscussion {
  id: string;
  deCabinet: boolean;
  auteurNom: string;
  texte: string;
  creeLe: string;
  luLe: string | null;
}

export interface ResumeDiscussion {
  dossierId: string;
  raisonSociale: string;
  nonLus: number;
  dernier: { deCabinet: boolean; auteurNom: string; texte: string; creeLe: string } | null;
}

export function listerDiscussions(): Promise<ResumeDiscussion[]> {
  return appelerApi<ResumeDiscussion[]>("/discussions");
}

export function lireNonLusCabinet(): Promise<{ nonLus: number }> {
  return appelerApi<{ nonLus: number }>("/discussions/non-lus");
}

export function lireDiscussion(dossierId: string): Promise<{ raisonSociale: string; messages: MessageDiscussion[] }> {
  return appelerApi<{ raisonSociale: string; messages: MessageDiscussion[] }>(
    `/dossiers/${encodeURIComponent(dossierId)}/discussion`,
  );
}

export function lireMaDiscussion(): Promise<{ cabinet: string | null; messages: MessageDiscussion[] }> {
  return appelerApi<{ cabinet: string | null; messages: MessageDiscussion[] }>("/ma-discussion");
}

export function lireMesNonLus(): Promise<{ nonLus: number; avecCabinet: boolean }> {
  return appelerApi<{ nonLus: number; avecCabinet: boolean }>("/ma-discussion/non-lus");
}

// Banque : relevés importés et rapprochement avec le grand livre
export type StatutLigneReleve = "A_RAPPROCHER" | "RAPPROCHEE" | "PASSEE" | "IGNOREE";

export interface ResumeReleve {
  id: string;
  compte: string;
  banque: string | null;
  nomFichier: string | null;
  du: string;
  au: string;
  creeLe: string;
  lignes: number;
  aTraiter: number;
}

export interface BanqueDossier {
  raisonSociale: string;
  releves: ResumeReleve[];
}

export interface LigneReleveDetail {
  id: string;
  date: string;
  libelle: string;
  montant: number;
  statut: StatutLigneReleve;
  ecriture: { journal: string; numero: number; date: string } | null;
}

export interface ReleveDetail {
  id: string;
  raisonSociale: string;
  compte: string;
  intituleCompte: string;
  banque: string | null;
  nomFichier: string | null;
  du: string;
  au: string;
  etat: {
    soldeReleve: number | null;
    soldeCompta: number;
    soldeComptaCorrige: number;
    soldeReleveCorrige: number | null;
    totalNonComptabilise: number;
    totalSansReleve: number;
  };
  lignes: LigneReleveDetail[];
  sansReleve: { id: string; date: string; libelle: string; montant: number; journal: string; numero: number }[];
}

export function lireBanque(dossierId: string): Promise<BanqueDossier> {
  return appelerApi<BanqueDossier>(`/dossiers/${encodeURIComponent(dossierId)}/banque`);
}

export function lireReleve(dossierId: string, releveId: string): Promise<ReleveDetail> {
  return appelerApi<ReleveDetail>(
    `/dossiers/${encodeURIComponent(dossierId)}/banque/releves/${encodeURIComponent(releveId)}`,
  );
}

// Lettrage : lignes des comptes de tiers rapprochées (facture et paiement)
export interface MouvementALettrer {
  id: string;
  date: string;
  journal: string;
  numero: number;
  libelle: string;
  debit: number;
  credit: number;
}

export interface LettrageDossier {
  raisonSociale: string;
  compte: string;
  intitule: string;
  comptes: { compte: string; intitule: string; nonLettres: number; solde: number }[];
  groupes: { tiers: string | null; solde: number; mouvements: MouvementALettrer[] }[];
  lettres: { lettre: string; le: string | null; tiers: string | null; montant: number; lignes: number }[];
}

export function lireLettrage(dossierId: string, compte?: string): Promise<LettrageDossier> {
  const filtre = compte ? `?compte=${encodeURIComponent(compte)}` : "";
  return appelerApi<LettrageDossier>(`/dossiers/${encodeURIComponent(dossierId)}/lettrage${filtre}`);
}

// Temps passé par le cabinet et rentabilité de chaque client
export type TacheTemps = "SAISIE" | "REVISION" | "PAIE" | "FISCAL" | "CONSEIL" | "AUTRE";

export interface TempsDossier {
  raisonSociale: string;
  mois: string;
  aujourdhui: string;
  totalMois: number;
  totalAnnee: number;
  saisies: {
    id: string;
    date: string;
    minutes: number;
    tache: TacheTemps;
    note: string | null;
    auteurNom: string;
    modifiable: boolean;
  }[];
}

export interface LigneRentabilite {
  dossierId: string;
  raisonSociale: string;
  responsable: string | null;
  minutes: number;
  honorairesHt: number;
  encaisse: number;
  cout: number;
  marge: number;
  tauxHoraire: number | null;
  prevuAnnuelHt: number | null;
}

export interface Rentabilite {
  annee: number;
  anneeCourante: number;
  coutHoraire: number;
  peutModifierCout: boolean;
  total: { minutes: number; honorairesHt: number; encaisse: number; cout: number; marge: number; tauxHoraire: number | null };
  lignes: LigneRentabilite[];
  collaborateurs: { nom: string; minutes: number }[];
  sansTemps: number;
}

export function lireTemps(dossierId: string, mois?: string): Promise<TempsDossier> {
  const filtre = mois ? `?mois=${encodeURIComponent(mois)}` : "";
  return appelerApi<TempsDossier>(`/dossiers/${encodeURIComponent(dossierId)}/temps${filtre}`);
}

export function lireRentabilite(annee?: string): Promise<Rentabilite> {
  const filtre = annee ? `?annee=${encodeURIComponent(annee)}` : "";
  return appelerApi<Rentabilite>(`/rentabilite${filtre}`);
}
