import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrigineEcriture, Prisma, StatutLigneReleve } from '@prisma/client';
import { createHash } from 'node:crypto';
import type { ChargeJeton } from '../auth/auth.service';
import { GrandLivreService } from '../comptabilite/grand-livre.service';
import { intituleDe } from '../comptabilite/plan-syscohada';
import { PrismaService } from '../prisma/prisma.service';
import type { ImportReleveDto, PasserLigneDto } from './dto/banque.dto';

const UN_JOUR_MS = 86_400_000;
// Une écriture de banque est rapprochée d'une ligne du relevé à 7 jours près
const ECART_JOURS = 7;

const jour = (valeur: string) => new Date(`${valeur}T00:00:00Z`);
const normaliser = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

// Journal de la trésorerie : banque ou mobile money
const journalDe = (compte: string) => (compte.startsWith('55') ? 'MM' : 'BQ');

@Injectable()
export class BanqueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grandLivre: GrandLivreService,
  ) {}

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true, raisonSociale: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  private async releveDuDossier(dossierId: string, releveId: string) {
    const releve = await this.prisma.releveBancaire.findFirst({
      where: { id: releveId, dossierId },
    });
    if (!releve) throw new NotFoundException('Relevé introuvable');
    return releve;
  }

  async lister(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const releves = await this.prisma.releveBancaire.findMany({
      where: { dossierId },
      orderBy: { au: 'desc' },
      include: { lignes: { select: { statut: true } } },
    });
    return {
      raisonSociale: dossier.raisonSociale,
      releves: releves.map((r) => ({
        id: r.id,
        compte: r.compte,
        banque: r.banque,
        nomFichier: r.nomFichier,
        du: r.du,
        au: r.au,
        creeLe: r.creeLe,
        lignes: r.lignes.length,
        aTraiter: r.lignes.filter(
          (l) => l.statut === StatutLigneReleve.A_RAPPROCHER,
        ).length,
      })),
    };
  }

  // Import d'un relevé : les lignes déjà importées (même date, montant, libellé) sont ignorées
  async importer(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: ImportReleveDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const dates = dto.lignes.map((l) => jour(l.date));
    if (dates.some((d) => Number.isNaN(d.getTime()))) {
      throw new BadRequestException('Une date du relevé est invalide');
    }
    const du = new Date(Math.min(...dates.map((d) => d.getTime())));
    const au = new Date(Math.max(...dates.map((d) => d.getTime())));

    // Empreinte de chaque ligne ; deux lignes identiques le même jour sont numérotées
    const vues = new Map<string, number>();
    const lignes = dto.lignes
      .filter((l) => l.montant !== 0)
      .map((l) => {
        const cle = `${dto.compte}|${l.date}|${l.montant}|${normaliser(l.libelle)}`;
        const rang = (vues.get(cle) ?? 0) + 1;
        vues.set(cle, rang);
        return {
          dossierId,
          date: jour(l.date),
          libelle: l.libelle.slice(0, 200) || 'Opération',
          montant: l.montant,
          empreinte: createHash('sha256')
            .update(`${cle}|${rang}`)
            .digest('hex'),
        };
      });

    if (lignes.length === 0) {
      throw new BadRequestException('Le relevé ne contient aucune opération');
    }

    const resultat = await this.prisma.$transaction(async (tx) => {
      const releve = await tx.releveBancaire.create({
        data: {
          dossierId,
          compte: dto.compte,
          banque: dto.banque || null,
          nomFichier: dto.nomFichier || null,
          soldeFinal: dto.soldeFinal ?? null,
          du,
          au,
          creeParId: utilisateur.sub,
        },
        select: { id: true },
      });
      const cree = await tx.ligneReleve.createMany({
        data: lignes.map((l) => ({ ...l, releveId: releve.id })),
        skipDuplicates: true,
      });
      // Tout le fichier est déjà dans Marly : on annule, pour ne pas créer un relevé vide
      if (cree.count === 0) {
        throw new ConflictException(
          `Ce relevé est déjà dans Marly : ses ${lignes.length} opérations ont été importées auparavant`,
        );
      }
      return { id: releve.id, importees: cree.count };
    });

    const rapprochees = await this.rapprocherAuto(dossierId, resultat.id);
    return {
      id: resultat.id,
      importees: resultat.importees,
      doublons: lignes.length - resultat.importees,
      rapprochees,
    };
  }

  // Associe chaque ligne libre à une écriture du compte de même montant, la plus proche en date
  private async rapprocherAuto(
    dossierId: string,
    releveId: string,
  ): Promise<number> {
    const releve = await this.releveDuDossier(dossierId, releveId);
    const libres = await this.prisma.ligneReleve.findMany({
      where: { releveId, statut: StatutLigneReleve.A_RAPPROCHER },
      orderBy: { date: 'asc' },
    });
    if (libres.length === 0) return 0;
    const debut = new Date(releve.du.getTime() - ECART_JOURS * UN_JOUR_MS);
    const fin = new Date(releve.au.getTime() + ECART_JOURS * UN_JOUR_MS);
    const [mouvements, dejaPris] = await Promise.all([
      this.prisma.mouvementComptable.findMany({
        where: {
          dossierId,
          compte: { startsWith: releve.compte },
          date: { gte: debut, lte: fin },
        },
        select: { id: true, date: true, debit: true, credit: true },
      }),
      this.prisma.ligneReleve.findMany({
        where: { dossierId, mouvementId: { not: null } },
        select: { mouvementId: true },
      }),
    ]);
    const pris = new Set(dejaPris.map((l) => l.mouvementId));
    let n = 0;
    for (const l of libres) {
      const candidats = mouvements.filter(
        (m) =>
          !pris.has(m.id) &&
          (l.montant > 0 ? m.debit === l.montant : m.credit === -l.montant) &&
          Math.abs(m.date.getTime() - l.date.getTime()) <=
            ECART_JOURS * UN_JOUR_MS,
      );
      if (candidats.length === 0) continue;
      candidats.sort(
        (a, b) =>
          Math.abs(a.date.getTime() - l.date.getTime()) -
          Math.abs(b.date.getTime() - l.date.getTime()),
      );
      const choisi = candidats[0];
      const maj = await this.prisma.ligneReleve.updateMany({
        where: {
          id: l.id,
          statut: StatutLigneReleve.A_RAPPROCHER,
          mouvementId: null,
        },
        data: {
          statut: StatutLigneReleve.RAPPROCHEE,
          mouvementId: choisi.id,
          traiteLe: new Date(),
        },
      });
      if (maj.count === 1) {
        pris.add(choisi.id);
        n += 1;
      }
    }
    return n;
  }

  async relancerRapprochement(
    utilisateur: ChargeJeton,
    dossierId: string,
    releveId: string,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    return { rapprochees: await this.rapprocherAuto(dossierId, releveId) };
  }

  // Le relevé, ses lignes et l'état de rapprochement à sa date de fin
  async detail(utilisateur: ChargeJeton, dossierId: string, releveId: string) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const releve = await this.releveDuDossier(dossierId, releveId);
    const [lignes, soldeCompta, mouvementsPeriode, lies, perso] =
      await Promise.all([
        this.prisma.ligneReleve.findMany({
          where: { releveId },
          orderBy: [{ date: 'asc' }, { id: 'asc' }],
        }),
        this.prisma.mouvementComptable.aggregate({
          where: {
            dossierId,
            compte: { startsWith: releve.compte },
            date: { lte: releve.au },
          },
          _sum: { debit: true, credit: true },
        }),
        this.prisma.mouvementComptable.findMany({
          where: {
            dossierId,
            compte: { startsWith: releve.compte },
            date: { gte: releve.du, lte: releve.au },
          },
          select: {
            id: true,
            date: true,
            libelle: true,
            debit: true,
            credit: true,
            ecriture: { select: { journal: true, numero: true } },
          },
          orderBy: { date: 'asc' },
        }),
        this.prisma.ligneReleve.findMany({
          where: { dossierId, mouvementId: { not: null } },
          select: { mouvementId: true },
        }),
        this.prisma.compteDossier.findMany({
          where: { dossierId },
          select: { numero: true, intitule: true },
        }),
      ]);
    const idsLies = new Set(lies.map((l) => l.mouvementId));
    const mouvementsLies = await this.prisma.mouvementComptable.findMany({
      where: {
        id: {
          in: lignes
            .map((l) => l.mouvementId)
            .filter((x): x is string => x !== null),
        },
      },
      select: {
        id: true,
        date: true,
        ecriture: { select: { journal: true, numero: true } },
      },
    });
    const parMouvement = new Map(mouvementsLies.map((m) => [m.id, m]));

    const solde =
      (soldeCompta._sum.debit ?? 0) - (soldeCompta._sum.credit ?? 0);
    const nonComptabilisees = lignes.filter(
      (l) => l.statut === StatutLigneReleve.A_RAPPROCHER,
    );
    const sansReleve = mouvementsPeriode.filter((m) => !idsLies.has(m.id));
    const totalNonComptabilise = nonComptabilisees.reduce(
      (s, l) => s + l.montant,
      0,
    );
    const totalSansReleve = sansReleve.reduce(
      (s, m) => s + m.debit - m.credit,
      0,
    );

    return {
      id: releve.id,
      raisonSociale: dossier.raisonSociale,
      compte: releve.compte,
      intituleCompte: intituleDe(
        releve.compte,
        new Map(perso.map((c) => [c.numero, c.intitule])),
      ),
      banque: releve.banque,
      nomFichier: releve.nomFichier,
      du: releve.du,
      au: releve.au,
      etat: {
        soldeReleve: releve.soldeFinal,
        soldeCompta: solde,
        // Solde comptable corrigé des lignes du relevé pas encore comptabilisées
        soldeComptaCorrige: solde + totalNonComptabilise,
        // Solde du relevé corrigé des écritures pas encore passées en banque
        soldeReleveCorrige:
          releve.soldeFinal === null
            ? null
            : releve.soldeFinal + totalSansReleve,
        totalNonComptabilise,
        totalSansReleve,
      },
      lignes: lignes.map((l) => {
        const m = l.mouvementId ? parMouvement.get(l.mouvementId) : undefined;
        return {
          id: l.id,
          date: l.date,
          libelle: l.libelle,
          montant: l.montant,
          statut: l.statut,
          ecriture: m
            ? {
                journal: m.ecriture.journal,
                numero: m.ecriture.numero,
                date: m.date,
              }
            : null,
        };
      }),
      sansReleve: sansReleve.map((m) => ({
        id: m.id,
        date: m.date,
        libelle: m.libelle,
        montant: m.debit - m.credit,
        journal: m.ecriture.journal,
        numero: m.ecriture.numero,
      })),
    };
  }

  private async ligneDuDossier(dossierId: string, ligneId: string) {
    const ligne = await this.prisma.ligneReleve.findFirst({
      where: { id: ligneId, dossierId },
      include: { releve: { select: { compte: true } } },
    });
    if (!ligne) throw new NotFoundException('Ligne introuvable');
    return ligne;
  }

  // Ligne sans écriture : Marly passe l'écriture de trésorerie avec la contrepartie choisie
  async passer(
    utilisateur: ChargeJeton,
    dossierId: string,
    ligneId: string,
    dto: PasserLigneDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const ligne = await this.ligneDuDossier(dossierId, ligneId);
    if (ligne.statut !== StatutLigneReleve.A_RAPPROCHER) {
      throw new ConflictException('Cette ligne est déjà traitée');
    }
    if (dto.compte.startsWith(ligne.releve.compte)) {
      throw new BadRequestException(
        'La contrepartie doit être un autre compte que celui du relevé',
      );
    }
    const montant = Math.abs(ligne.montant);
    const entree = ligne.montant > 0;
    const libelle = (dto.libelle || ligne.libelle).slice(0, 120);
    await this.prisma.$transaction(async (tx) => {
      const ecriture = await this.grandLivre.passer(tx, {
        dossierId,
        journal: journalDe(ligne.releve.compte),
        date: ligne.date,
        libelle,
        origine: OrigineEcriture.BANQUE,
        origineId: `releve:${ligne.id}`,
        creeParId: utilisateur.sub,
        lignes: entree
          ? [
              { compte: ligne.releve.compte, debit: montant, credit: 0 },
              { compte: dto.compte, debit: 0, credit: montant },
            ]
          : [
              { compte: dto.compte, debit: montant, credit: 0 },
              { compte: ligne.releve.compte, debit: 0, credit: montant },
            ],
      });
      const tresorerie = await tx.mouvementComptable.findFirst({
        where: { ecritureId: ecriture.id, compte: ligne.releve.compte },
        select: { id: true },
      });
      const maj = await tx.ligneReleve.updateMany({
        where: { id: ligne.id, statut: StatutLigneReleve.A_RAPPROCHER },
        data: {
          statut: StatutLigneReleve.PASSEE,
          mouvementId: tresorerie?.id ?? null,
          traiteLe: new Date(),
        },
      });
      if (maj.count !== 1)
        throw new ConflictException('Cette ligne est déjà traitée');
    });
    return { id: ligne.id };
  }

  async ignorer(utilisateur: ChargeJeton, dossierId: string, ligneId: string) {
    await this.verifierDossier(utilisateur, dossierId);
    const ligne = await this.ligneDuDossier(dossierId, ligneId);
    if (ligne.statut !== StatutLigneReleve.A_RAPPROCHER) {
      throw new ConflictException('Cette ligne est déjà traitée');
    }
    await this.prisma.ligneReleve.update({
      where: { id: ligne.id },
      data: { statut: StatutLigneReleve.IGNOREE, traiteLe: new Date() },
    });
    return { id: ligne.id };
  }

  // Défaire un rapprochement ou une ligne ignorée ; une écriture passée se contre-passe dans la comptabilité
  async retablir(utilisateur: ChargeJeton, dossierId: string, ligneId: string) {
    await this.verifierDossier(utilisateur, dossierId);
    const ligne = await this.ligneDuDossier(dossierId, ligneId);
    if (ligne.statut === StatutLigneReleve.PASSEE) {
      throw new ConflictException(
        'Une écriture a été passée pour cette ligne : corrige-la dans la comptabilité',
      );
    }
    await this.prisma.ligneReleve.update({
      where: { id: ligne.id },
      data: {
        statut: StatutLigneReleve.A_RAPPROCHER,
        mouvementId: null,
        traiteLe: null,
      },
    });
    return { id: ligne.id };
  }

  async supprimer(
    utilisateur: ChargeJeton,
    dossierId: string,
    releveId: string,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    await this.releveDuDossier(dossierId, releveId);
    const passees = await this.prisma.ligneReleve.count({
      where: { releveId, statut: StatutLigneReleve.PASSEE },
    });
    if (passees > 0) {
      throw new ConflictException(
        `${passees} ligne${passees > 1 ? 's ont' : ' a'} donné lieu à une écriture : le relevé est conservé`,
      );
    }
    try {
      await this.prisma.releveBancaire.delete({ where: { id: releveId } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError)
        throw new NotFoundException('Relevé introuvable');
      throw e;
    }
    return { id: releveId };
  }
}
