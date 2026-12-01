import { Injectable, NotFoundException } from '@nestjs/common';
import { StatutDemande, StatutPiece } from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { DossiersService } from '../dossiers/dossiers.service';
import { PrismaService } from '../prisma/prisma.service';

export type Gravite = 'BLOQUANT' | 'A_REGARDER' | 'CONFORME';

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

const montant = new Intl.NumberFormat('fr-FR');
const fcfa = (n: number) => `${montant.format(n).replace(/\s/g, ' ')} FCFA`;
const jourFr = (d: Date) =>
  d.toISOString().slice(0, 10).split('-').reverse().join('/');

// Au-delà de ce montant, une dépense en charges ressemble à un achat d'immobilisation
const SEUIL_IMMOBILISATION = 500_000;
const UN_JOUR_MS = 86_400_000;

@Injectable()
export class RevisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossiersService,
  ) {}

  // Contrôles automatiques d'un exercice : chacun dit ce qui va, ou montre où regarder
  async lire(
    dossierId: string,
    utilisateur: ChargeJeton,
    annee: number,
  ): Promise<Revision> {
    try {
      await this.dossiers.verifierAcces(dossierId, utilisateur);
    } catch {
      throw new NotFoundException('Dossier introuvable');
    }
    const debut = new Date(Date.UTC(annee, 0, 1));
    const fin = new Date(Date.UTC(annee + 1, 0, 1));
    const exercice = { dossierId, date: { gte: debut, lt: fin } };

    const [
      soldes,
      caisse,
      ecritures,
      grosses,
      piecesSansNiu,
      enRetard,
      demandes,
    ] = await Promise.all([
      this.prisma.mouvementComptable.groupBy({
        by: ['compte'],
        where: { dossierId, date: { lt: fin } },
        _sum: { debit: true, credit: true },
      }),
      this.prisma.mouvementComptable.findMany({
        where: { dossierId, compte: { startsWith: '57' }, date: { lt: fin } },
        orderBy: [{ date: 'asc' }, { ordre: 'asc' }],
        select: { date: true, debit: true, credit: true },
      }),
      this.prisma.ecritureComptable.count({ where: exercice }),
      this.prisma.mouvementComptable.findMany({
        where: {
          ...exercice,
          compte: { startsWith: '6' },
          debit: { gte: SEUIL_IMMOBILISATION },
        },
        orderBy: { debit: 'desc' },
        take: 10,
        select: { date: true, compte: true, libelle: true, debit: true },
      }),
      this.prisma.piece.findMany({
        where: {
          dossierId,
          statut: StatutPiece.TRAITEE,
          date: { gte: debut, lt: fin },
          fournisseur: { not: null },
          niuTiers: null,
          factureId: null,
        },
        select: { fournisseur: true, montantTtc: true },
      }),
      this.prisma.piece.findMany({
        where: {
          dossierId,
          statut: { in: [StatutPiece.RECUE, StatutPiece.A_COMPLETER] },
          creeLe: { lt: new Date(Date.now() - 30 * UN_JOUR_MS) },
        },
        select: { numero: true, fournisseur: true, categorie: true },
        take: 20,
      }),
      this.prisma.demandePiece.findMany({
        where: {
          dossierId,
          statut: StatutDemande.OUVERTE,
          echeance: { lt: new Date() },
        },
        select: { description: true, echeance: true },
        take: 20,
      }),
    ]);

    const solde = (prefixe: string) =>
      soldes
        .filter((s) => s.compte.startsWith(prefixe))
        .reduce((t, s) => t + (s._sum.debit ?? 0) - (s._sum.credit ?? 0), 0);
    const parCompte = (prefixe: string) =>
      soldes
        .filter((s) => s.compte.startsWith(prefixe))
        .map((s) => ({
          compte: s.compte,
          solde: (s._sum.debit ?? 0) - (s._sum.credit ?? 0),
        }));

    const controles: Controle[] = [];
    const ajouter = (c: Controle) => controles.push(c);

    // 1. Équilibre général
    const totalDebit = soldes.reduce((t, s) => t + (s._sum.debit ?? 0), 0);
    const totalCredit = soldes.reduce((t, s) => t + (s._sum.credit ?? 0), 0);
    ajouter({
      code: 'EQUILIBRE',
      cycle: 'Général',
      titre: 'La balance est équilibrée',
      resultat:
        totalDebit === totalCredit
          ? `Débit = crédit = ${fcfa(totalDebit)}`
          : `Écart de ${fcfa(Math.abs(totalDebit - totalCredit))}`,
      gravite: totalDebit === totalCredit ? 'CONFORME' : 'BLOQUANT',
      details: [],
    });

    // 2. La caisse ne passe jamais sous zéro : on ne sort pas plus d'espèces qu'il n'y en a
    let cumul = 0;
    const negatifs: string[] = [];
    let jourCourant = '';
    let soldeDuJour = 0;
    const cloreJour = () => {
      if (
        jourCourant &&
        soldeDuJour < 0 &&
        jourCourant >= debut.toISOString().slice(0, 10)
      ) {
        negatifs.push(
          `Créditrice le ${jourCourant.split('-').reverse().join('/')} : − ${fcfa(-soldeDuJour)}`,
        );
      }
    };
    for (const m of caisse) {
      const j = m.date.toISOString().slice(0, 10);
      if (j !== jourCourant) {
        cloreJour();
        jourCourant = j;
      }
      cumul += m.debit - m.credit;
      soldeDuJour = cumul;
    }
    cloreJour();
    ajouter({
      code: 'CAISSE',
      cycle: 'Trésorerie',
      titre: 'La caisse n’est jamais créditrice',
      resultat:
        negatifs.length === 0
          ? 'Aucun jour sous zéro'
          : `${negatifs.length} jour${negatifs.length > 1 ? 's' : ''} sous zéro`,
      gravite: negatifs.length === 0 ? 'CONFORME' : 'BLOQUANT',
      details: negatifs.slice(0, 10),
    });

    // 3. Banque à découvert
    const banques = parCompte('52').filter((b) => b.solde < 0);
    ajouter({
      code: 'BANQUE',
      cycle: 'Trésorerie',
      titre: 'Les comptes bancaires ne sont pas à découvert',
      resultat:
        banques.length === 0
          ? 'Aucun découvert en fin de période'
          : `${banques.length} compte${banques.length > 1 ? 's' : ''} créditeur${banques.length > 1 ? 's' : ''}`,
      gravite: banques.length === 0 ? 'CONFORME' : 'A_REGARDER',
      details: banques.map((b) => `${b.compte} : − ${fcfa(-b.solde)}`),
    });

    // 4. Compte d'attente soldé
    const attente = solde('47');
    ajouter({
      code: 'ATTENTE',
      cycle: 'Général',
      titre: 'Les comptes d’attente (47) sont soldés',
      resultat:
        attente === 0 ? 'Soldés' : `Solde de ${fcfa(Math.abs(attente))}`,
      gravite: attente === 0 ? 'CONFORME' : 'BLOQUANT',
      details: parCompte('47')
        .filter((c) => c.solde !== 0)
        .map(
          (c) =>
            `${c.compte} : ${fcfa(Math.abs(c.solde))} ${c.solde > 0 ? 'débiteur' : 'créditeur'}`,
        ),
    });

    // 5. Tiers dans le bon sens : un fournisseur se doit, un client doit
    const fournisseursDebiteurs = parCompte('40').filter((c) => c.solde > 0);
    const clientsCrediteurs = parCompte('41').filter((c) => c.solde < 0);
    ajouter({
      code: 'TIERS',
      cycle: 'Achats et ventes',
      titre: 'Fournisseurs créditeurs, clients débiteurs',
      resultat:
        fournisseursDebiteurs.length + clientsCrediteurs.length === 0
          ? 'Tous dans le bon sens'
          : `${fournisseursDebiteurs.length + clientsCrediteurs.length} compte(s) à l’envers`,
      gravite:
        fournisseursDebiteurs.length + clientsCrediteurs.length === 0
          ? 'CONFORME'
          : 'A_REGARDER',
      details: [
        ...fournisseursDebiteurs.map(
          (c) =>
            `Fournisseur ${c.compte} débiteur de ${fcfa(c.solde)} (avance ou double paiement ?)`,
        ),
        ...clientsCrediteurs.map(
          (c) =>
            `Client ${c.compte} créditeur de ${fcfa(-c.solde)} (avance ou avoir à rembourser ?)`,
        ),
      ],
    });

    // 6. TVA dans le bon sens
    const tvaCollectee = solde('443');
    const tvaDeductible = solde('445');
    const tvaAnormale = tvaCollectee > 0 || tvaDeductible < 0;
    ajouter({
      code: 'TVA',
      cycle: 'TVA et impôts',
      titre: 'TVA collectée créditrice, TVA récupérable débitrice',
      resultat: tvaAnormale
        ? 'Un compte de TVA est dans le mauvais sens'
        : `TVA collectée ${fcfa(-tvaCollectee)} · récupérable ${fcfa(tvaDeductible)}`,
      gravite: tvaAnormale ? 'BLOQUANT' : 'CONFORME',
      details: [
        ...(tvaCollectee > 0 ? [`443 débiteur de ${fcfa(tvaCollectee)}`] : []),
        ...(tvaDeductible < 0
          ? [`445 créditeur de ${fcfa(-tvaDeductible)}`]
          : []),
      ],
    });

    // 7. NIU des fournisseurs : obligatoire pour déduire la TVA et pour la DSF
    const sansNiu = new Map<string, number>();
    for (const p of piecesSansNiu) {
      const nom = p.fournisseur ?? '';
      sansNiu.set(nom, (sansNiu.get(nom) ?? 0) + p.montantTtc);
    }
    ajouter({
      code: 'NIU',
      cycle: 'Achats et ventes',
      titre: 'Les fournisseurs ont un NIU',
      resultat:
        sansNiu.size === 0
          ? 'Tous les fournisseurs identifiés'
          : `${sansNiu.size} fournisseur${sansNiu.size > 1 ? 's' : ''} sans NIU`,
      gravite: sansNiu.size === 0 ? 'CONFORME' : 'A_REGARDER',
      details: [...sansNiu.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([nom, total]) => `${nom} · ${fcfa(total)} de pièces`),
    });

    // 8. Grosses dépenses en charges : peut-être une immobilisation à amortir
    ajouter({
      code: 'IMMOBILISATIONS',
      cycle: 'Immobilisations',
      titre: `Aucune charge de plus de ${fcfa(SEUIL_IMMOBILISATION)} ne cache une immobilisation`,
      resultat:
        grosses.length === 0
          ? 'Aucune dépense de ce montant en charges'
          : `${grosses.length} dépense${grosses.length > 1 ? 's' : ''} à vérifier`,
      gravite: grosses.length === 0 ? 'CONFORME' : 'A_REGARDER',
      details: grosses.map(
        (g) =>
          `${jourFr(g.date)} · ${g.compte} · ${g.libelle} · ${fcfa(g.debit)}`,
      ),
    });

    // 9. Pièces en souffrance
    ajouter({
      code: 'PIECES',
      cycle: 'Pièces',
      titre: 'Aucune pièce n’attend depuis plus de 30 jours',
      resultat:
        enRetard.length === 0
          ? 'Toutes les pièces sont traitées à temps'
          : `${enRetard.length}${enRetard.length === 20 ? '+' : ''} pièce${enRetard.length > 1 ? 's' : ''} en attente`,
      gravite: enRetard.length === 0 ? 'CONFORME' : 'A_REGARDER',
      details: enRetard.map(
        (p) => `${p.numero ?? 'Sans numéro'} · ${p.fournisseur ?? p.categorie}`,
      ),
    });

    // 10. Demandes du cabinet restées sans réponse
    ajouter({
      code: 'DEMANDES',
      cycle: 'Pièces',
      titre: 'Les pièces demandées au client sont arrivées',
      resultat:
        demandes.length === 0
          ? 'Aucune demande en retard'
          : `${demandes.length} demande${demandes.length > 1 ? 's' : ''} dépassée${demandes.length > 1 ? 's' : ''}`,
      gravite: demandes.length === 0 ? 'CONFORME' : 'A_REGARDER',
      details: demandes.map(
        (d) => `${d.description} · attendue le ${jourFr(d.echeance)}`,
      ),
    });

    return {
      annee,
      ecritures,
      controles,
      conformes: controles.filter((c) => c.gravite === 'CONFORME').length,
      bloquants: controles.filter((c) => c.gravite === 'BLOQUANT').length,
      aRegarder: controles.filter((c) => c.gravite === 'A_REGARDER').length,
    };
  }
}
