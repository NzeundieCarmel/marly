import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { intituleDe } from '../comptabilite/plan-syscohada';
import { PrismaService } from '../prisma/prisma.service';

// Comptes de tiers lettrables : fournisseurs, clients, personnel, organismes sociaux
const RACINES = ['40', '41', '42', '43'];
const FILTRE_TIERS = RACINES.map((r) => ({ compte: { startsWith: r } }));
const LETTRES_RECENTES = 30;

interface Mvt {
  id: string;
  compte: string;
  date: Date;
  tiers: string | null;
  debit: number;
  credit: number;
}

// « Ets KAMGA & Fils » et « ETS KAMGA ET FILS » désignent le même tiers
function cleTiers(tiers: string | null): string {
  if (!tiers) return '';
  return tiers
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// A, B, … Z, AA, AB, … ZZ, AAA
function lettreSuivante(derniere: string | null): string {
  if (!derniere) return 'A';
  const chiffres = derniere.split('').map((c) => c.charCodeAt(0) - 65);
  let i = chiffres.length - 1;
  while (i >= 0 && chiffres[i] === 25) {
    chiffres[i] = 0;
    i -= 1;
  }
  if (i < 0) chiffres.unshift(0);
  else chiffres[i] += 1;
  return chiffres.map((n) => String.fromCharCode(65 + n)).join('');
}

const ecartJours = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime());

@Injectable()
export class LettrageService {
  constructor(private readonly prisma: PrismaService) {}

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true, raisonSociale: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  // Un lettrage à la fois par dossier, pour que deux lettres ne soient jamais attribuées en double
  private async verrouiller(tx: Prisma.TransactionClient, dossierId: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lettrage:${dossierId}`}))`;
  }

  private async derniereLettre(
    tx: Prisma.TransactionClient,
    dossierId: string,
  ): Promise<string | null> {
    const [ligne] = await tx.$queryRaw<{ lettre: string }[]>`
      SELECT "lettre" FROM "MouvementComptable"
      WHERE "dossierId" = ${dossierId} AND "lettre" IS NOT NULL
      ORDER BY length("lettre") DESC, "lettre" DESC
      LIMIT 1`;
    return ligne?.lettre ?? null;
  }

  async lire(utilisateur: ChargeJeton, dossierId: string, compte?: string) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const [soldes, perso] = await Promise.all([
      this.prisma.mouvementComptable.groupBy({
        by: ['compte'],
        where: { dossierId, lettre: null, OR: FILTRE_TIERS },
        _sum: { debit: true, credit: true },
        _count: { _all: true },
        orderBy: { compte: 'asc' },
      }),
      this.prisma.compteDossier.findMany({
        where: { dossierId },
        select: { numero: true, intitule: true },
      }),
    ]);
    const intitules = new Map(perso.map((c) => [c.numero, c.intitule]));
    const comptes = soldes.map((s) => ({
      compte: s.compte,
      intitule: intituleDe(s.compte, intitules),
      nonLettres: s._count._all,
      solde: (s._sum.debit ?? 0) - (s._sum.credit ?? 0),
    }));
    const choisi =
      compte && /^4[0-3]\d{0,8}$/.test(compte)
        ? compte
        : (comptes.find((c) => c.compte.startsWith('411'))?.compte ??
          comptes[0]?.compte ??
          '411');

    const [libres, lettres] = await Promise.all([
      this.prisma.mouvementComptable.findMany({
        where: { dossierId, compte: choisi, lettre: null },
        orderBy: [{ date: 'asc' }, { ordre: 'asc' }],
        select: {
          id: true,
          date: true,
          libelle: true,
          tiers: true,
          debit: true,
          credit: true,
          ecriture: { select: { journal: true, numero: true } },
        },
        take: 2000,
      }),
      this.prisma.mouvementComptable.findMany({
        where: { dossierId, compte: choisi, lettre: { not: null } },
        orderBy: { lettreLe: 'desc' },
        select: { lettre: true, lettreLe: true, tiers: true, debit: true },
        take: 1000,
      }),
    ]);

    // Les lignes non lettrées, regroupées par tiers
    const groupes = new Map<
      string,
      { tiers: string | null; solde: number; mouvements: typeof libres }
    >();
    for (const m of libres) {
      const cle = cleTiers(m.tiers);
      const g = groupes.get(cle) ?? {
        tiers: m.tiers,
        solde: 0,
        mouvements: [],
      };
      g.solde += m.debit - m.credit;
      g.mouvements.push(m);
      groupes.set(cle, g);
    }
    const listeGroupes = [...groupes.entries()]
      .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
      .map(([, g]) => ({
        tiers: g.tiers,
        solde: g.solde,
        mouvements: g.mouvements.map((m) => ({
          id: m.id,
          date: m.date,
          journal: m.ecriture.journal,
          numero: m.ecriture.numero,
          libelle: m.libelle,
          debit: m.debit,
          credit: m.credit,
        })),
      }));

    // Les derniers lettrages, pour pouvoir les défaire
    const parLettre = new Map<
      string,
      {
        lettre: string;
        le: Date | null;
        tiers: string | null;
        montant: number;
        lignes: number;
      }
    >();
    for (const m of lettres) {
      if (!m.lettre) continue;
      const l = parLettre.get(m.lettre) ?? {
        lettre: m.lettre,
        le: m.lettreLe,
        tiers: m.tiers,
        montant: 0,
        lignes: 0,
      };
      l.montant += m.debit;
      l.lignes += 1;
      if (!l.tiers && m.tiers) l.tiers = m.tiers;
      parLettre.set(m.lettre, l);
    }

    return {
      raisonSociale: dossier.raisonSociale,
      compte: choisi,
      intitule: intituleDe(choisi, intitules),
      comptes,
      groupes: listeGroupes,
      lettres: [...parLettre.values()].slice(0, LETTRES_RECENTES),
    };
  }

  async lettrer(utilisateur: ChargeJeton, dossierId: string, ids: string[]) {
    await this.verifierDossier(utilisateur, dossierId);
    const uniques = [...new Set(ids)];
    if (uniques.length < 2) {
      throw new BadRequestException('Choisis au moins deux lignes à lettrer');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.verrouiller(tx, dossierId);
      const ms = await tx.mouvementComptable.findMany({
        where: { id: { in: uniques }, dossierId, lettre: null },
        select: { id: true, compte: true, debit: true, credit: true },
      });
      if (ms.length !== uniques.length) {
        throw new ConflictException(
          'Certaines lignes sont déjà lettrées : recharge la page',
        );
      }
      const comptes = new Set(ms.map((m) => m.compte));
      if (comptes.size > 1) {
        throw new BadRequestException(
          'Les lignes à lettrer doivent être sur le même compte',
        );
      }
      const [compte] = [...comptes];
      if (!RACINES.some((r) => compte.startsWith(r))) {
        throw new BadRequestException('Ce compte ne se lettre pas');
      }
      const debit = ms.reduce((s, m) => s + m.debit, 0);
      const credit = ms.reduce((s, m) => s + m.credit, 0);
      if (debit !== credit || debit === 0) {
        throw new BadRequestException(
          `Lettrage impossible : débit ${debit}, crédit ${credit}. Les deux doivent être égaux`,
        );
      }
      const lettre = lettreSuivante(await this.derniereLettre(tx, dossierId));
      await tx.mouvementComptable.updateMany({
        where: { id: { in: uniques }, lettre: null },
        data: { lettre, lettreLe: new Date() },
      });
      return { lettre, montant: debit };
    });
  }

  async delettrer(
    utilisateur: ChargeJeton,
    dossierId: string,
    compte: string,
    lettre: string,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const r = await this.prisma.mouvementComptable.updateMany({
      where: { dossierId, compte, lettre },
      data: { lettre: null, lettreLe: null },
    });
    if (r.count === 0) throw new NotFoundException('Lettrage introuvable');
    return { lignes: r.count };
  }

  // Lettrage automatique : facture et paiement du même montant, puis tiers entièrement soldés
  async auto(utilisateur: ChargeJeton, dossierId: string, compte?: string) {
    await this.verifierDossier(utilisateur, dossierId);
    return this.prisma.$transaction(
      async (tx) => {
        await this.verrouiller(tx, dossierId);
        const libres: Mvt[] = await tx.mouvementComptable.findMany({
          where: {
            dossierId,
            lettre: null,
            ...(compte ? { compte } : { OR: FILTRE_TIERS }),
          },
          orderBy: [{ date: 'asc' }, { ordre: 'asc' }],
          select: {
            id: true,
            compte: true,
            date: true,
            tiers: true,
            debit: true,
            credit: true,
          },
        });

        const groupes: string[][] = [];
        const pris = new Set<string>();
        const parCompte = new Map<string, Mvt[]>();
        for (const m of libres) {
          parCompte.set(m.compte, [...(parCompte.get(m.compte) ?? []), m]);
        }

        // Paire débit-crédit du même montant, la plus proche en date
        const apparier = (
          debits: Mvt[],
          credits: Mvt[],
          seulSiUnique: boolean,
        ) => {
          for (const d of debits) {
            if (pris.has(d.id)) continue;
            const candidats = credits.filter(
              (c) => !pris.has(c.id) && c.credit === d.debit,
            );
            if (candidats.length === 0) continue;
            if (seulSiUnique && candidats.length > 1) continue;
            candidats.sort(
              (a, b) => ecartJours(a.date, d.date) - ecartJours(b.date, d.date),
            );
            pris.add(d.id);
            pris.add(candidats[0].id);
            groupes.push([d.id, candidats[0].id]);
          }
        };

        for (const lignes of parCompte.values()) {
          const parTiers = new Map<string, Mvt[]>();
          for (const m of lignes) {
            const cle = cleTiers(m.tiers);
            if (cle) parTiers.set(cle, [...(parTiers.get(cle) ?? []), m]);
          }
          // 1. Même tiers, même montant
          for (const t of parTiers.values()) {
            apparier(
              t.filter((m) => m.debit > 0),
              t.filter((m) => m.credit > 0),
              false,
            );
          }
          // 2. Même tiers : le reste se solde exactement
          for (const t of parTiers.values()) {
            const reste = t.filter((m) => !pris.has(m.id));
            const solde = reste.reduce((s, m) => s + m.debit - m.credit, 0);
            if (reste.length >= 2 && reste.length <= 200 && solde === 0) {
              reste.forEach((m) => pris.add(m.id));
              groupes.push(reste.map((m) => m.id));
            }
          }
          // 3. Ligne sans tiers (paiement passé depuis la banque) : seulement si un seul montant correspond
          const reste = lignes.filter((m) => !pris.has(m.id));
          const sansTiers = reste.filter((m) => !cleTiers(m.tiers));
          apparier(
            sansTiers.filter((m) => m.debit > 0),
            reste.filter((m) => m.credit > 0),
            true,
          );
          apparier(
            reste.filter((m) => m.debit > 0),
            sansTiers.filter((m) => m.credit > 0),
            true,
          );
        }

        let lettre = await this.derniereLettre(tx, dossierId);
        const maintenant = new Date();
        for (const ids of groupes) {
          lettre = lettreSuivante(lettre);
          const r = await tx.mouvementComptable.updateMany({
            where: { id: { in: ids }, lettre: null },
            data: { lettre, lettreLe: maintenant },
          });
          if (r.count !== ids.length) {
            throw new ConflictException(
              'Le lettrage a changé pendant le calcul : relance-le',
            );
          }
        }
        return {
          lettrages: groupes.length,
          lignes: groupes.reduce((s, g) => s + g.length, 0),
        };
      },
      { timeout: 30_000 },
    );
  }
}
