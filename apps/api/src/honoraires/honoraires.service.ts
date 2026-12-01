import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PeriodiciteHonoraires,
  Prisma,
  StatutHonoraires,
} from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  EncaissementDto,
  FicheCabinetDto,
  LettreMissionDto,
} from './dto/honoraires.dto';

// Taux normal de la TVA au Cameroun (19,25 % avec les centimes additionnels)
const TAUX_TVA = 19.25;
const DELAI_PAIEMENT_JOURS = 15;
const UN_JOUR_MS = 86_400_000;

const FICHE_CABINET = {
  nom: true,
  niu: true,
  rccm: true,
  ville: true,
  adresse: true,
  telephone: true,
  email: true,
  banque: true,
  compte: true,
} as const;

const vide = (valeur: string | undefined) => (valeur ? valeur : null);

const INCLURE_FACTURE = {
  dossier: { select: { raisonSociale: true, niu: true } },
  reglements: {
    orderBy: [{ date: 'asc' as const }, { creeLe: 'asc' as const }],
    select: { id: true, date: true, montant: true, mode: true },
  },
} satisfies Prisma.FactureHonorairesInclude;

type FactureChargee = Prisma.FactureHonorairesGetPayload<{
  include: typeof INCLURE_FACTURE;
}>;

const NOMS_MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export type EtatHonoraires =
  'PAYEE' | 'PARTIELLE' | 'EN_RETARD' | 'A_PAYER' | 'ANNULEE';

// Jour courant à l'heure du Cameroun, au format AAAA-MM-JJ
function aujourdhui(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Douala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const enDate = (jour: string) => new Date(`${jour}T00:00:00.000Z`);
const jourDe = (date: Date) => date.toISOString().slice(0, 10);

// Période facturée selon le rythme de la lettre de mission
export function periodeDe(
  periodicite: PeriodiciteHonoraires,
  jour: string,
): { cle: string; libelle: string } {
  const annee = Number(jour.slice(0, 4));
  const mois = Number(jour.slice(5, 7));
  if (periodicite === PeriodiciteHonoraires.MENSUELLE) {
    return {
      cle: jour.slice(0, 7),
      libelle: `Honoraires de ${NOMS_MOIS[mois - 1]} ${annee}`,
    };
  }
  if (periodicite === PeriodiciteHonoraires.TRIMESTRIELLE) {
    const trimestre = Math.ceil(mois / 3);
    return {
      cle: `${annee}-T${trimestre}`,
      libelle: `Honoraires du ${trimestre === 1 ? '1er' : `${trimestre}e`} trimestre ${annee}`,
    };
  }
  return { cle: String(annee), libelle: `Honoraires de l'année ${annee}` };
}

function etatDe(
  f: {
    statut: StatutHonoraires;
    totalTtc: number;
    montantRegle: number;
    dateEcheance: Date;
  },
  ceJour: string,
): EtatHonoraires {
  if (f.statut === StatutHonoraires.ANNULEE) return 'ANNULEE';
  if (f.montantRegle >= f.totalTtc) return 'PAYEE';
  if (jourDe(f.dateEcheance) < ceJour) return 'EN_RETARD';
  return f.montantRegle > 0 ? 'PARTIELLE' : 'A_PAYER';
}

function versResume(
  f: {
    id: string;
    numero: string;
    dossierId: string;
    periode: string;
    libelle: string;
    totalTtc: number;
    montantRegle: number;
    statut: StatutHonoraires;
    dateEmission: Date;
    dateEcheance: Date;
    dossier: { raisonSociale: string };
  },
  ceJour: string,
) {
  const etat = etatDe(f, ceJour);
  return {
    id: f.id,
    numero: f.numero,
    dossierId: f.dossierId,
    client: f.dossier.raisonSociale,
    periode: f.periode,
    libelle: f.libelle,
    totalTtc: f.totalTtc,
    montantRegle: f.montantRegle,
    reste: etat === 'ANNULEE' ? 0 : Math.max(0, f.totalTtc - f.montantRegle),
    etat,
    dateEmission: f.dateEmission,
    dateEcheance: f.dateEcheance,
  };
}

@Injectable()
export class HonorairesService {
  constructor(private readonly prisma: PrismaService) {}

  // Facturer, encaisser et fixer les honoraires : le responsable du cabinet seulement
  private exigerResponsable(utilisateur: ChargeJeton) {
    if (utilisateur.role !== 'RESPONSABLE') {
      throw new ForbiddenException(
        'Seul le responsable du cabinet gère les honoraires',
      );
    }
  }

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
  }

  // Clients dont la lettre de mission demande une facture pour la période en cours
  private async aFacturer(cabinetId: string, ceJour: string) {
    const lettres = await this.prisma.lettreMission.findMany({
      where: { cabinetId, actif: true, dateDebut: { lte: enDate(ceJour) } },
      select: {
        dossierId: true,
        montantHt: true,
        periodicite: true,
        avecTva: true,
        dossier: { select: { raisonSociale: true } },
      },
    });
    if (lettres.length === 0) return [];
    const periodes = lettres.map((l) => ({
      ...l,
      ...periodeDe(l.periodicite, ceJour),
    }));
    const deja = await this.prisma.factureHonoraires.findMany({
      where: {
        OR: periodes.map((p) => ({ dossierId: p.dossierId, periode: p.cle })),
      },
      select: { dossierId: true, periode: true },
    });
    const faites = new Set(deja.map((d) => `${d.dossierId}:${d.periode}`));
    return periodes
      .filter((p) => !faites.has(`${p.dossierId}:${p.cle}`))
      .map((p) => {
        const tva = p.avecTva ? Math.round((p.montantHt * TAUX_TVA) / 100) : 0;
        return {
          dossierId: p.dossierId,
          raisonSociale: p.dossier.raisonSociale,
          periode: p.cle,
          libelle: p.libelle,
          montantHt: p.montantHt,
          tva,
          totalTtc: p.montantHt + tva,
        };
      });
  }

  async tableau(utilisateur: ChargeJeton) {
    const cabinetId = utilisateur.cabinetId;
    const ceJour = aujourdhui();
    const debutMois = enDate(`${ceJour.slice(0, 7)}-01`);

    const [dossiers, factures, encaisse, aFacturer] = await Promise.all([
      this.prisma.dossier.findMany({
        where: { cabinetId },
        orderBy: { raisonSociale: 'asc' },
        select: {
          id: true,
          raisonSociale: true,
          lettreMission: {
            select: {
              montantHt: true,
              periodicite: true,
              avecTva: true,
              actif: true,
            },
          },
        },
      }),
      this.prisma.factureHonoraires.findMany({
        where: { cabinetId },
        orderBy: [{ dateEmission: 'desc' }, { numero: 'desc' }],
        take: 300,
        include: { dossier: { select: { raisonSociale: true } } },
      }),
      this.prisma.reglementHonoraires.aggregate({
        where: { facture: { cabinetId }, date: { gte: debutMois } },
        _sum: { montant: true },
      }),
      this.aFacturer(cabinetId, ceJour),
    ]);

    const resumes = factures.map((f) => versResume(f, ceJour));
    const clients = dossiers
      .map((d) => {
        const siennes = resumes.filter((f) => f.dossierId === d.id);
        const lettre = d.lettreMission?.actif ? d.lettreMission : null;
        return {
          dossierId: d.id,
          raisonSociale: d.raisonSociale,
          lettre: lettre
            ? {
                montantHt: lettre.montantHt,
                periodicite: lettre.periodicite,
                avecTva: lettre.avecTva,
              }
            : null,
          du: siennes.reduce((t, f) => t + f.reste, 0),
          enRetard: siennes
            .filter((f) => f.etat === 'EN_RETARD')
            .reduce((t, f) => t + f.reste, 0),
          factures: siennes.length,
        };
      })
      .filter((c) => c.lettre || c.factures > 0)
      .sort((a, b) => b.du - a.du);

    return {
      aujourdhui: ceJour,
      aFacturer,
      clients,
      factures: resumes,
      resume: {
        aEncaisser: resumes.reduce((t, f) => t + f.reste, 0),
        enRetard: resumes
          .filter((f) => f.etat === 'EN_RETARD')
          .reduce((t, f) => t + f.reste, 0),
        encaisseMois: encaisse._sum.montant ?? 0,
        factureMois: resumes
          .filter(
            (f) =>
              f.etat !== 'ANNULEE' &&
              jourDe(f.dateEmission).slice(0, 7) === ceJour.slice(0, 7),
          )
          .reduce((t, f) => t + f.totalTtc, 0),
      },
    };
  }

  // Une facture par client et par période, numérotée HON-AAAA-0001 pour tout le cabinet
  async facturer(utilisateur: ChargeJeton) {
    this.exigerResponsable(utilisateur);
    const cabinetId = utilisateur.cabinetId;
    const ceJour = aujourdhui();
    const annee = Number(ceJour.slice(0, 4));
    const echeance = new Date(
      enDate(ceJour).getTime() + DELAI_PAIEMENT_JOURS * UN_JOUR_MS,
    );
    const liste = await this.aFacturer(cabinetId, ceJour);
    let creees = 0;
    for (const a of liste) {
      try {
        await this.prisma.$transaction(async (tx) => {
          const [{ dernier }] = await tx.$queryRaw<{ dernier: number }[]>`
            INSERT INTO "CompteurHonoraires" ("cabinetId", "annee", "dernier")
            VALUES (${cabinetId}, ${annee}, 1)
            ON CONFLICT ("cabinetId", "annee")
            DO UPDATE SET "dernier" = "CompteurHonoraires"."dernier" + 1
            RETURNING "dernier"`;
          await tx.factureHonoraires.create({
            data: {
              cabinetId,
              dossierId: a.dossierId,
              numero: `HON-${annee}-${String(Number(dernier)).padStart(4, '0')}`,
              annee,
              periode: a.periode,
              libelle: a.libelle,
              montantHt: a.montantHt,
              tva: a.tva,
              totalTtc: a.totalTtc,
              dateEmission: enDate(ceJour),
              dateEcheance: echeance,
              creeParId: utilisateur.sub,
            },
          });
        });
        creees++;
      } catch (erreur) {
        // Déjà facturée entre-temps (double clic) : on passe au client suivant
        if (
          erreur instanceof Prisma.PrismaClientKnownRequestError &&
          erreur.code === 'P2002'
        ) {
          continue;
        }
        throw erreur;
      }
    }
    return { creees };
  }

  private async charger(utilisateur: ChargeJeton, id: string) {
    const f = await this.prisma.factureHonoraires.findFirst({
      where: { id, cabinetId: utilisateur.cabinetId },
      include: INCLURE_FACTURE,
    });
    if (!f) throw new NotFoundException('Facture introuvable');
    return f;
  }

  // La facture avec les coordonnées actuelles du cabinet qui l'a émise
  private async detail(f: FactureChargee) {
    const cabinet = await this.prisma.cabinet.findUnique({
      where: { id: f.cabinetId },
      select: FICHE_CABINET,
    });
    return {
      ...versResume(f, aujourdhui()),
      montantHt: f.montantHt,
      tva: f.tva,
      tauxTva: f.tva > 0 ? TAUX_TVA : 0,
      clientNiu: f.dossier.niu,
      cabinet: {
        nom: cabinet?.nom ?? '',
        niu: cabinet?.niu ?? null,
        rccm: cabinet?.rccm ?? null,
        ville: cabinet?.ville ?? null,
        adresse: cabinet?.adresse ?? null,
        telephone: cabinet?.telephone ?? null,
        email: cabinet?.email ?? null,
        banque: cabinet?.banque ?? null,
        compte: cabinet?.compte ?? null,
      },
      reglements: f.reglements,
    };
  }

  async lireFacture(utilisateur: ChargeJeton, id: string) {
    return this.detail(await this.charger(utilisateur, id));
  }

  private dossierDe(utilisateur: ChargeJeton): string {
    if (!utilisateur.dossierId) {
      throw new ForbiddenException('Aucun dossier rattaché à ce compte');
    }
    return utilisateur.dossierId;
  }

  // Pour l'entreprise : les factures d'honoraires reçues de son cabinet
  async mesFactures(utilisateur: ChargeJeton) {
    const dossierId = this.dossierDe(utilisateur);
    const ceJour = aujourdhui();
    const factures = await this.prisma.factureHonoraires.findMany({
      where: { dossierId, statut: StatutHonoraires.EMISE },
      orderBy: [{ dateEmission: 'desc' }, { numero: 'desc' }],
      take: 50,
      include: { dossier: { select: { raisonSociale: true } } },
    });
    const resumes = factures.map((f) => versResume(f, ceJour));
    return {
      factures: resumes,
      du: resumes.reduce((t, f) => t + f.reste, 0),
      enRetard: resumes
        .filter((f) => f.etat === 'EN_RETARD')
        .reduce((t, f) => t + f.reste, 0),
    };
  }

  async maFacture(utilisateur: ChargeJeton, id: string) {
    const dossierId = this.dossierDe(utilisateur);
    const f = await this.prisma.factureHonoraires.findFirst({
      where: { id, dossierId, statut: StatutHonoraires.EMISE },
      include: INCLURE_FACTURE,
    });
    if (!f) throw new NotFoundException('Facture introuvable');
    return this.detail(f);
  }

  async lireFicheCabinet(utilisateur: ChargeJeton) {
    const cabinet = await this.prisma.cabinet.findUnique({
      where: { id: utilisateur.cabinetId },
      select: FICHE_CABINET,
    });
    if (!cabinet) throw new NotFoundException('Cabinet introuvable');
    return cabinet;
  }

  async modifierFicheCabinet(utilisateur: ChargeJeton, dto: FicheCabinetDto) {
    this.exigerResponsable(utilisateur);
    await this.prisma.cabinet.update({
      where: { id: utilisateur.cabinetId },
      data: {
        nom: dto.nom,
        niu: vide(dto.niu),
        rccm: vide(dto.rccm),
        ville: vide(dto.ville),
        adresse: vide(dto.adresse),
        telephone: vide(dto.telephone),
        email: vide(dto.email),
        banque: vide(dto.banque),
        compte: vide(dto.compte),
      },
    });
    return this.lireFicheCabinet(utilisateur);
  }

  async encaisser(utilisateur: ChargeJeton, id: string, dto: EncaissementDto) {
    this.exigerResponsable(utilisateur);
    const f = await this.charger(utilisateur, id);
    const ceJour = aujourdhui();
    if (f.statut !== StatutHonoraires.EMISE) {
      throw new ConflictException(
        'Une facture annulée ne reçoit pas de règlement',
      );
    }
    if (dto.date > ceJour) {
      throw new BadRequestException(
        'La date du règlement ne peut pas être dans le futur',
      );
    }
    if (dto.date < jourDe(f.dateEmission)) {
      throw new BadRequestException(
        'Le règlement ne peut pas précéder la date de la facture',
      );
    }
    const reste = f.totalTtc - f.montantRegle;
    if (dto.montant > reste) {
      throw new BadRequestException(
        `Le montant dépasse le reste à payer (${reste} FCFA)`,
      );
    }
    await this.prisma.$transaction(async (tx) => {
      // Le total ne change que s'il n'a pas bougé depuis la lecture
      const maj = await tx.factureHonoraires.updateMany({
        where: {
          id,
          montantRegle: f.montantRegle,
          statut: StatutHonoraires.EMISE,
        },
        data: { montantRegle: { increment: dto.montant } },
      });
      if (maj.count !== 1) {
        throw new ConflictException(
          "Un autre règlement vient d'être enregistré. Réessaie.",
        );
      }
      await tx.reglementHonoraires.create({
        data: {
          factureId: id,
          date: enDate(dto.date),
          montant: dto.montant,
          mode: dto.mode,
          creeParId: utilisateur.sub,
        },
      });
    });
    return this.lireFacture(utilisateur, id);
  }

  // Annulée seulement si rien n'a été encaissé ; la période peut alors être refacturée
  async annuler(utilisateur: ChargeJeton, id: string) {
    this.exigerResponsable(utilisateur);
    const f = await this.charger(utilisateur, id);
    const maj = await this.prisma.factureHonoraires.updateMany({
      where: { id, statut: StatutHonoraires.EMISE, montantRegle: 0 },
      data: {
        statut: StatutHonoraires.ANNULEE,
        periode: `${f.periode}~${f.id}`,
      },
    });
    if (maj.count !== 1) {
      throw new ConflictException(
        'Seule une facture émise et sans règlement peut être annulée',
      );
    }
    return this.lireFacture(utilisateur, id);
  }

  async lireLettre(utilisateur: ChargeJeton, dossierId: string) {
    await this.verifierDossier(utilisateur, dossierId);
    const lettre = await this.prisma.lettreMission.findUnique({
      where: { dossierId },
      select: {
        montantHt: true,
        periodicite: true,
        avecTva: true,
        missions: true,
        dateDebut: true,
        actif: true,
      },
    });
    return { lettre };
  }

  async enregistrerLettre(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: LettreMissionDto,
  ) {
    this.exigerResponsable(utilisateur);
    await this.verifierDossier(utilisateur, dossierId);
    const donnees = {
      montantHt: dto.montantHt,
      periodicite: dto.periodicite,
      avecTva: dto.avecTva,
      missions: dto.missions || null,
      dateDebut: enDate(dto.dateDebut),
      actif: true,
    };
    await this.prisma.lettreMission.upsert({
      where: { dossierId },
      create: {
        dossierId,
        cabinetId: utilisateur.cabinetId,
        creeParId: utilisateur.sub,
        ...donnees,
      },
      update: donnees,
    });
    return this.lireLettre(utilisateur, dossierId);
  }

  async arreterLettre(utilisateur: ChargeJeton, dossierId: string) {
    this.exigerResponsable(utilisateur);
    await this.verifierDossier(utilisateur, dossierId);
    await this.prisma.lettreMission.updateMany({
      where: { dossierId },
      data: { actif: false },
    });
    return this.lireLettre(utilisateur, dossierId);
  }
}
