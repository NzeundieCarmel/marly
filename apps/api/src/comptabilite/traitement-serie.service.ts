import { HttpException, Injectable } from '@nestjs/common';
import { StatutPiece } from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { ComptabiliteService } from './comptabilite.service';
import type { Souvenir } from './memoire-comptes.service';
import type { LigneEcritureProposee } from './plan-comptable';

// APPRISE : le compte vient de la mémoire du fournisseur ; VENTE : facture émise avec Marly
export type Confiance = 'APPRISE' | 'VENTE' | 'A_VERIFIER' | 'INCOMPLETE';

export interface PieceATraiter {
  id: string;
  numero: string | null;
  date: Date;
  montantTtc: number;
  fournisseur: string | null;
  categorie: string;
  dossier: { id: string; raisonSociale: string };
  journal: string;
  lignes: LigneEcritureProposee[];
  souvenir: Souvenir | null;
  confiance: Confiance;
}

const MAX_LISTE = 200;

@Injectable()
export class TraitementSerieService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compta: ComptabiliteService,
  ) {}

  // Pièces reçues de tous les dossiers du cabinet, chacune avec l'écriture que Marly propose
  async lister(
    utilisateur: ChargeJeton,
    dossierId?: string,
  ): Promise<PieceATraiter[]> {
    const pieces = await this.prisma.piece.findMany({
      where: {
        AND: [
          { statut: StatutPiece.RECUE },
          { dossier: { cabinetId: utilisateur.cabinetId } },
          ...(dossierId ? [{ dossierId }] : []),
        ],
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: MAX_LISTE,
      select: { id: true, numero: true },
    });
    const liste: PieceATraiter[] = [];
    for (const p of pieces) {
      try {
        const d = await this.compta.detail(p.id, utilisateur);
        const debit = d.ecriture.lignes.reduce((s, l) => s + l.debit, 0);
        const credit = d.ecriture.lignes.reduce((s, l) => s + l.credit, 0);
        const complete =
          d.ecriture.lignes.length >= 2 && debit > 0 && debit === credit;
        const confiance: Confiance = !complete
          ? 'INCOMPLETE'
          : d.piece.factureId
            ? 'VENTE'
            : d.ecriture.souvenir
              ? 'APPRISE'
              : 'A_VERIFIER';
        liste.push({
          id: p.id,
          numero: p.numero,
          date: d.piece.date,
          montantTtc: d.piece.montantTtc,
          fournisseur: d.piece.fournisseur,
          categorie: d.piece.categorie,
          dossier: { id: d.dossier.id, raisonSociale: d.dossier.raisonSociale },
          journal: d.ecriture.journal,
          lignes: d.ecriture.lignes,
          souvenir: d.ecriture.souvenir ?? null,
          confiance,
        });
      } catch {
        // Pièce devenue inaccessible entre-temps : elle n'est pas proposée
      }
    }
    return liste;
  }

  // Valide chaque pièce avec l'écriture proposée ; une pièce refusée n'arrête pas les autres
  async valider(
    utilisateur: ChargeJeton,
    ids: string[],
  ): Promise<{ validees: number; refusees: { id: string; raison: string }[] }> {
    let validees = 0;
    const refusees: { id: string; raison: string }[] = [];
    for (const id of [...new Set(ids)]) {
      try {
        const d = await this.compta.detail(id, utilisateur);
        if (d.piece.statut !== StatutPiece.RECUE) {
          refusees.push({ id, raison: 'déjà traitée' });
          continue;
        }
        await this.compta.valider(id, utilisateur, {
          journal: d.ecriture.journal,
          lignes: d.ecriture.lignes.map((l) => ({
            compte: l.compte,
            libelle: l.libelle,
            tiers: l.tiers,
            debit: l.debit,
            credit: l.credit,
          })),
        });
        validees++;
      } catch (erreur) {
        refusees.push({
          id,
          raison: erreur instanceof HttpException ? erreur.message : 'refusée',
        });
      }
    }
    return { validees, refusees };
  }
}
