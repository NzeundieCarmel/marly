import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { OrigineEcriture, Prisma } from '@prisma/client';
import type { ModeReglement } from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { GrandLivreService } from '../comptabilite/grand-livre.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReglementDto } from './dto/reglement.dto';

export type EtatPaiement = 'PAYEE' | 'PARTIELLE' | 'EN_RETARD' | 'A_PAYER';

export interface Paiement {
  factureId: string;
  netAPayer: number;
  montantRegle: number;
  reste: number;
  etat: EtatPaiement | null;
  dateEcheance: Date | null;
  derniereRelanceLe: Date | null;
  reglements: {
    id: string;
    date: Date;
    montant: number;
    mode: ModeReglement;
    reference: string | null;
  }[];
}

export interface ResumePaiement {
  factureId: string;
  etat: EtatPaiement | null;
  reste: number;
}

// Où entre l'argent selon le mode de règlement : journal et compte de trésorerie
const TRESORERIE: Record<ModeReglement, { journal: string; compte: string }> = {
  ESPECES: { journal: 'CA', compte: '571' },
  MTN_MOMO: { journal: 'MM', compte: '552' },
  ORANGE_MONEY: { journal: 'MM', compte: '552' },
  VIREMENT: { journal: 'BQ', compte: '521' },
  CHEQUE: { journal: 'BQ', compte: '521' },
  // Mode non précisé : compte d'attente, à reclasser à la révision
  AUTRE: { journal: 'OD', compte: '471' },
};

interface ReglementAComptabiliser {
  id: string;
  dossierId: string;
  date: Date;
  montant: number;
  mode: ModeReglement;
  numeroFacture: string | null;
  client: string;
  creeParId: string;
}

// Jour courant à l'heure du Cameroun, au format AAAA-MM-JJ
function aujourdhui(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Douala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function jour(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function origineDe(reglementId: string): string {
  return `facture:${reglementId}`;
}

function nomClient(clientFige: Prisma.JsonValue, nom: string): string {
  const fige = (clientFige as { nom?: string } | null)?.nom;
  return (fige || nom).slice(0, 80);
}

// Seule une facture émise et non annulée a un état de paiement ; le retard prime sur l'acompte
function etatDe(
  f: {
    type: string;
    statut: string;
    netAPayer: number;
    montantRegle: number;
    dateEcheance: Date | null;
  },
  ceJour: string,
): EtatPaiement | null {
  if (f.type !== 'FACTURE' || f.statut !== 'EMISE') return null;
  if (f.montantRegle >= f.netAPayer) return 'PAYEE';
  if (f.dateEcheance && jour(f.dateEcheance) < ceJour) return 'EN_RETARD';
  return f.montantRegle > 0 ? 'PARTIELLE' : 'A_PAYER';
}

@Injectable()
export class ReglementsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ReglementsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly grandLivre: GrandLivreService,
  ) {}

  private dossierDe(utilisateur: ChargeJeton): string {
    if (!utilisateur.dossierId)
      throw new ForbiddenException('Aucun dossier rattaché à ce compte');
    return utilisateur.dossierId;
  }

  // L'entreprise tient elle-même sa comptabilité : chaque encaissement passe au grand livre
  private async autonome(dossierId: string): Promise<boolean> {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: { cabinet: { select: { autonome: true } } },
    });
    return dossier?.cabinet.autonome ?? false;
  }

  // Débit trésorerie, crédit client : l'argent entre, le client ne doit plus rien
  private comptabiliser(
    tx: Prisma.TransactionClient,
    r: ReglementAComptabiliser,
  ): Promise<{ id: string; numero: number }> {
    const t = TRESORERIE[r.mode];
    return this.grandLivre.passer(tx, {
      dossierId: r.dossierId,
      journal: t.journal,
      date: r.date,
      libelle: `Règlement ${r.numeroFacture ?? 'facture'} · ${r.client}`,
      origine: OrigineEcriture.REGLEMENT,
      origineId: origineDe(r.id),
      creeParId: r.creeParId,
      lignes: [
        { compte: t.compte, debit: r.montant, credit: 0 },
        { compte: '411', tiers: r.client, debit: 0, credit: r.montant },
      ],
    });
  }

  // Au démarrage : passe les règlements enregistrés avant que Marly ne les comptabilise
  async onApplicationBootstrap(): Promise<void> {
    try {
      const n = await this.rattraper();
      if (n > 0) {
        this.logger.log(
          `${n} règlement(s) de facture comptabilisé(s) après coup`,
        );
      }
    } catch (erreur) {
      this.logger.error(
        `Rattrapage des règlements impossible : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
      );
    }
  }

  async rattraper(): Promise<number> {
    const reglements = await this.prisma.reglementFacture.findMany({
      where: { facture: { dossier: { cabinet: { autonome: true } } } },
      select: {
        id: true,
        date: true,
        montant: true,
        mode: true,
        creeParId: true,
        facture: {
          select: {
            dossierId: true,
            numero: true,
            clientFige: true,
            client: { select: { nom: true } },
          },
        },
      },
      orderBy: { date: 'asc' },
    });
    if (reglements.length === 0) return 0;
    const deja = await this.prisma.ecritureComptable.findMany({
      where: {
        origine: OrigineEcriture.REGLEMENT,
        origineId: { in: reglements.map((r) => origineDe(r.id)) },
      },
      select: { origineId: true },
    });
    const faits = new Set(deja.map((e) => e.origineId));
    let n = 0;
    for (const r of reglements) {
      if (faits.has(origineDe(r.id))) continue;
      await this.prisma.$transaction((tx) =>
        this.comptabiliser(tx, {
          id: r.id,
          dossierId: r.facture.dossierId,
          date: r.date,
          montant: r.montant,
          mode: r.mode,
          numeroFacture: r.facture.numero,
          client: nomClient(r.facture.clientFige, r.facture.client.nom),
          creeParId: r.creeParId,
        }),
      );
      n++;
    }
    return n;
  }

  async lister(utilisateur: ChargeJeton): Promise<ResumePaiement[]> {
    const ceJour = aujourdhui();
    const factures = await this.prisma.facture.findMany({
      where: {
        dossierId: this.dossierDe(utilisateur),
        type: 'FACTURE',
        statut: 'EMISE',
      },
      select: {
        id: true,
        type: true,
        statut: true,
        netAPayer: true,
        montantRegle: true,
        dateEcheance: true,
      },
    });
    return factures.map((f) => ({
      factureId: f.id,
      etat: etatDe(f, ceJour),
      reste: Math.max(0, f.netAPayer - f.montantRegle),
    }));
  }

  async lire(utilisateur: ChargeJeton, factureId: string): Promise<Paiement> {
    const f = await this.prisma.facture.findFirst({
      where: {
        AND: [{ id: factureId }, { dossierId: this.dossierDe(utilisateur) }],
      },
      select: {
        id: true,
        type: true,
        statut: true,
        netAPayer: true,
        montantRegle: true,
        dateEcheance: true,
        derniereRelanceLe: true,
        reglements: {
          orderBy: [{ date: 'asc' }, { creeLe: 'asc' }],
          select: {
            id: true,
            date: true,
            montant: true,
            mode: true,
            reference: true,
          },
        },
      },
    });
    if (!f) throw new NotFoundException('Facture introuvable');
    return {
      factureId: f.id,
      netAPayer: f.netAPayer,
      montantRegle: f.montantRegle,
      reste: Math.max(0, f.netAPayer - f.montantRegle),
      etat: etatDe(f, aujourdhui()),
      dateEcheance: f.dateEcheance,
      derniereRelanceLe: f.derniereRelanceLe,
      reglements: f.reglements,
    };
  }

  async enregistrer(
    utilisateur: ChargeJeton,
    factureId: string,
    dto: ReglementDto,
  ): Promise<Paiement> {
    const dossierId = this.dossierDe(utilisateur);
    const ceJour = aujourdhui();
    const autonome = await this.autonome(dossierId);

    await this.prisma.$transaction(async (tx) => {
      const f = await tx.facture.findFirst({
        where: { AND: [{ id: factureId }, { dossierId }] },
        select: {
          type: true,
          statut: true,
          numero: true,
          netAPayer: true,
          montantRegle: true,
          dateEmission: true,
          clientFige: true,
          client: { select: { nom: true } },
        },
      });
      if (!f) throw new NotFoundException('Facture introuvable');
      if (f.type !== 'FACTURE' || f.statut !== 'EMISE') {
        throw new ConflictException(
          'Seule une facture émise, et non annulée, peut recevoir un règlement',
        );
      }
      if (dto.date > ceJour)
        throw new BadRequestException(
          'La date du règlement ne peut pas être dans le futur',
        );
      const emission = f.dateEmission ? jour(f.dateEmission) : null;
      if (emission && dto.date < emission) {
        throw new BadRequestException(
          "Le règlement ne peut pas précéder la date d'émission de la facture",
        );
      }
      const reste = f.netAPayer - f.montantRegle;
      if (dto.montant > reste) {
        throw new BadRequestException(
          `Le montant dépasse le reste à payer (${reste} FCFA)`,
        );
      }

      // Le total ne change que s'il n'a pas bougé depuis la lecture : deux saisies simultanées ne dépassent jamais le dû
      const maj = await tx.facture.updateMany({
        where: { id: factureId, montantRegle: f.montantRegle },
        data: { montantRegle: { increment: dto.montant } },
      });
      if (maj.count !== 1)
        throw new ConflictException(
          "Un autre règlement vient d'être enregistré. Réessayez.",
        );

      const reglement = await tx.reglementFacture.create({
        data: {
          factureId,
          date: new Date(`${dto.date}T00:00:00.000Z`),
          montant: dto.montant,
          mode: dto.mode,
          reference: dto.reference || null,
          creeParId: utilisateur.sub,
        },
        select: { id: true, date: true },
      });

      // Même transaction : pas de règlement sans son écriture d'encaissement
      if (autonome) {
        await this.comptabiliser(tx, {
          id: reglement.id,
          dossierId,
          date: reglement.date,
          montant: dto.montant,
          mode: dto.mode,
          numeroFacture: f.numero,
          client: nomClient(f.clientFige, f.client.nom),
          creeParId: utilisateur.sub,
        });
      }
    });
    return this.lire(utilisateur, factureId);
  }

  // Pour corriger une erreur de saisie : l'écriture d'encaissement est contre-passée, jamais effacée
  async supprimer(
    utilisateur: ChargeJeton,
    factureId: string,
    reglementId: string,
  ): Promise<Paiement> {
    const dossierId = this.dossierDe(utilisateur);
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.reglementFacture.findFirst({
        where: {
          AND: [{ id: reglementId }, { factureId }, { facture: { dossierId } }],
        },
        select: { montant: true },
      });
      if (!r) throw new NotFoundException('Règlement introuvable');
      const sup = await tx.reglementFacture.deleteMany({
        where: { id: reglementId },
      });
      if (sup.count !== 1) throw new NotFoundException('Règlement introuvable');
      await tx.facture.update({
        where: { id: factureId },
        data: { montantRegle: { decrement: r.montant } },
      });

      const ecriture = await tx.ecritureComptable.findFirst({
        where: {
          origine: OrigineEcriture.REGLEMENT,
          origineId: origineDe(reglementId),
        },
        select: {
          journal: true,
          libelle: true,
          mouvements: {
            orderBy: { ordre: 'asc' },
            select: { compte: true, tiers: true, debit: true, credit: true },
          },
        },
      });
      if (ecriture) {
        await this.grandLivre.passer(tx, {
          dossierId,
          journal: ecriture.journal,
          date: new Date(`${aujourdhui()}T00:00:00.000Z`),
          libelle: `Annulation · ${ecriture.libelle}`,
          origine: OrigineEcriture.REGLEMENT,
          origineId: `${origineDe(reglementId)}:annulation`,
          creeParId: utilisateur.sub,
          lignes: ecriture.mouvements.map((m) => ({
            compte: m.compte,
            tiers: m.tiers,
            debit: m.credit,
            credit: m.debit,
          })),
        });
      }
    });
    return this.lire(utilisateur, factureId);
  }

  // Note la date de la relance ; le message WhatsApp est composé par l'interface
  async relancer(
    utilisateur: ChargeJeton,
    factureId: string,
  ): Promise<Paiement> {
    const paiement = await this.lire(utilisateur, factureId);
    if (!paiement.etat || paiement.etat === 'PAYEE') {
      throw new ConflictException('Cette facture ne demande pas de relance');
    }
    await this.prisma.facture.update({
      where: { id: factureId },
      data: { derniereRelanceLe: new Date() },
    });
    return this.lire(utilisateur, factureId);
  }
}
