import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role, StatutDemande } from '@prisma/client';
import { MessagerieService } from '../messagerie/messagerie.service';
import { PrismaService } from '../prisma/prisma.service';

const UNE_MINUTE_MS = 60_000;
// Passage toutes les 5 minutes
const PERIODE_MS = 5 * UNE_MINUTE_MS;
// Au plus un e-mail toutes les 30 minutes par personne
const INTERVALLE_MIN_MS = 30 * UNE_MINUTE_MS;
// Un message lu dans les 2 minutes ne déclenche pas d'e-mail : la personne était devant Marly
const DELAI_LECTURE_MS = 2 * UNE_MINUTE_MS;
// Rien de plus vieux que 2 jours : pas de rattrapage d'un historique ancien
const FENETRE_MS = 2 * 24 * 60 * UNE_MINUTE_MS;

const dateCourte = (d: Date) =>
  d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Africa/Douala',
  });

interface Destinataire {
  id: string;
  nom: string;
  email: string;
  role: Role;
  dernierAvisLe: Date | null;
}

interface Contenu {
  // Messages non lus, par dossier
  messages: Map<
    string,
    { raisonSociale: string; cabinet: string; nombre: number; dernier: Date }
  >;
  // Relances de pièces (entreprise seulement)
  relances: { id: string; description: string; echeance: Date }[];
}

@Injectable()
export class AvisService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly journal = new Logger(AvisService.name);
  private readonly urlPublique: string;
  private depart?: NodeJS.Timeout;
  private minuteur?: NodeJS.Timeout;
  private enCours = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly messagerie: MessagerieService,
    config: ConfigService,
  ) {
    this.urlPublique = (
      config.get<string>('MARLY_URL_PUBLIQUE') ?? 'https://marly-compta.com'
    ).replace(/\/$/, '');
  }

  onApplicationBootstrap() {
    this.depart = setTimeout(() => void this.tourner(), UNE_MINUTE_MS);
    this.minuteur = setInterval(() => void this.tourner(), PERIODE_MS);
    this.depart.unref();
    this.minuteur.unref();
  }

  onModuleDestroy() {
    if (this.depart) clearTimeout(this.depart);
    if (this.minuteur) clearInterval(this.minuteur);
  }

  async tourner(maintenant = new Date()): Promise<void> {
    if (this.enCours) return;
    this.enCours = true;
    try {
      const envoyes = await this.prevenir(maintenant);
      if (envoyes > 0)
        this.journal.log(`${envoyes} e-mail(s) de prévenance envoyé(s)`);
    } catch (erreur) {
      this.journal.error(
        'Passage des e-mails de prévenance interrompu',
        erreur instanceof Error ? erreur.stack : String(erreur),
      );
    } finally {
      this.enCours = false;
    }
  }

  private async prevenir(maintenant: Date): Promise<number> {
    const depuis = new Date(maintenant.getTime() - FENETRE_MS);
    const avant = new Date(maintenant.getTime() - DELAI_LECTURE_MS);

    const [messages, relances] = await Promise.all([
      this.prisma.message.findMany({
        where: { luLe: null, creeLe: { gte: depuis, lte: avant } },
        select: {
          dossierId: true,
          deCabinet: true,
          creeLe: true,
          dossier: {
            select: {
              raisonSociale: true,
              cabinetId: true,
              responsableId: true,
              cabinet: { select: { nom: true } },
            },
          },
        },
      }),
      this.prisma.demandePiece.findMany({
        where: {
          statut: StatutDemande.OUVERTE,
          relanceAviseeLe: null,
          relanceLe: { gte: depuis },
        },
        select: {
          id: true,
          dossierId: true,
          description: true,
          echeance: true,
        },
      }),
    ]);
    if (messages.length === 0 && relances.length === 0) return 0;

    // Les personnes concernées : gérants des dossiers et membres des cabinets
    const dossiersPme = new Set<string>([
      ...messages.filter((m) => m.deCabinet).map((m) => m.dossierId),
      ...relances.map((r) => r.dossierId),
    ]);
    const cabinets = new Set(
      messages.filter((m) => !m.deCabinet).map((m) => m.dossier.cabinetId),
    );
    const selection = {
      id: true,
      nom: true,
      email: true,
      role: true,
      dossierId: true,
      cabinetId: true,
      dernierAvisLe: true,
    } as const;
    const [gerants, membres] = await Promise.all([
      this.prisma.utilisateur.findMany({
        where: {
          role: Role.PME,
          dossierId: { in: [...dossiersPme] },
          email: { not: null },
        },
        select: selection,
      }),
      this.prisma.utilisateur.findMany({
        where: {
          role: { in: [Role.RESPONSABLE, Role.COMPTABLE] },
          cabinetId: { in: [...cabinets] },
          email: { not: null },
        },
        select: selection,
      }),
    ]);

    const contenus = new Map<string, { qui: Destinataire; contenu: Contenu }>();
    const contenuDe = (u: (typeof gerants)[number]) => {
      let c = contenus.get(u.id);
      if (!c) {
        c = {
          qui: {
            id: u.id,
            nom: u.nom,
            email: u.email as string,
            role: u.role,
            dernierAvisLe: u.dernierAvisLe,
          },
          contenu: { messages: new Map(), relances: [] },
        };
        contenus.set(u.id, c);
      }
      return c.contenu;
    };

    for (const m of messages) {
      // Le cabinet écrit : les gérants du dossier. Le gérant écrit : le responsable du dossier, sinon tout le cabinet
      const cibles = m.deCabinet
        ? gerants.filter((g) => g.dossierId === m.dossierId)
        : this.membresAPrevenir(
            membres,
            m.dossier.cabinetId,
            m.dossier.responsableId,
          );
      for (const u of cibles) {
        // Déjà signalé dans un e-mail précédent
        if (u.dernierAvisLe && m.creeLe <= u.dernierAvisLe) continue;
        const parDossier = contenuDe(u).messages;
        const actuel = parDossier.get(m.dossierId) ?? {
          raisonSociale: m.dossier.raisonSociale,
          cabinet: m.dossier.cabinet.nom,
          nombre: 0,
          dernier: m.creeLe,
        };
        actuel.nombre += 1;
        if (m.creeLe > actuel.dernier) actuel.dernier = m.creeLe;
        parDossier.set(m.dossierId, actuel);
      }
    }
    for (const r of relances) {
      for (const g of gerants.filter((x) => x.dossierId === r.dossierId)) {
        contenuDe(g).relances.push({
          id: r.id,
          description: r.description,
          echeance: r.echeance,
        });
      }
    }

    // Relances sans aucun gérant joignable par e-mail : rien à envoyer, on ne les relit plus
    const joignables = new Set(gerants.map((g) => g.dossierId));
    const sansDestinataire = relances
      .filter((r) => !joignables.has(r.dossierId))
      .map((r) => r.id);
    if (sansDestinataire.length > 0) {
      await this.prisma.demandePiece.updateMany({
        where: { id: { in: sansDestinataire } },
        data: { relanceAviseeLe: maintenant },
      });
    }

    let envoyes = 0;
    for (const { qui, contenu } of contenus.values()) {
      if (contenu.messages.size === 0 && contenu.relances.length === 0)
        continue;
      if (
        qui.dernierAvisLe &&
        maintenant.getTime() - qui.dernierAvisLe.getTime() < INTERVALLE_MIN_MS
      ) {
        continue; // trop tôt : ce sera pour un prochain passage
      }
      const { sujet, texte } =
        qui.role === Role.PME
          ? this.pourGerant(qui, contenu)
          : this.pourCabinet(qui, contenu);
      try {
        await this.messagerie.envoyer(qui.email, sujet, texte);
      } catch (erreur) {
        this.journal.warn(
          `E-mail de prévenance non envoyé (${qui.id}) : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
        );
        continue;
      }
      envoyes += 1;
      await this.prisma.utilisateur.update({
        where: { id: qui.id },
        data: { dernierAvisLe: maintenant },
      });
      if (contenu.relances.length > 0) {
        await this.prisma.demandePiece.updateMany({
          where: {
            id: { in: contenu.relances.map((r) => r.id) },
            relanceAviseeLe: null,
          },
          data: { relanceAviseeLe: maintenant },
        });
      }
    }
    return envoyes;
  }

  // Le responsable du dossier s'il a un e-mail, sinon toute l'équipe du cabinet
  private membresAPrevenir<T extends { id: string; cabinetId: string }>(
    membres: T[],
    cabinetId: string,
    responsableId: string | null,
  ): T[] {
    const equipe = membres.filter((u) => u.cabinetId === cabinetId);
    const responsable = responsableId
      ? equipe.filter((u) => u.id === responsableId)
      : [];
    return responsable.length > 0 ? responsable : equipe;
  }

  // L'entreprise : vouvoiement
  private pourGerant(
    qui: Destinataire,
    c: Contenu,
  ): { sujet: string; texte: string } {
    const lignes = [`Bonjour ${qui.nom},`, ''];
    const totalMessages = [...c.messages.values()].reduce(
      (s, m) => s + m.nombre,
      0,
    );
    if (totalMessages > 0) {
      const cabinet = [...c.messages.values()][0].cabinet;
      lignes.push(
        `${cabinet} vous a écrit : ${totalMessages} nouveau${totalMessages > 1 ? 'x' : ''} message${totalMessages > 1 ? 's' : ''} dans Marly.`,
        `Lire et répondre : ${this.urlPublique}/envoyer/messages`,
        '',
      );
    }
    if (c.relances.length > 0) {
      lignes.push('Votre cabinet attend encore ces pièces :');
      for (const r of c.relances) {
        lignes.push(`- ${r.description} (avant le ${dateCourte(r.echeance)})`);
      }
      lignes.push(`Envoyer une photo : ${this.urlPublique}/envoyer`, '');
    }
    lignes.push(
      'Vous recevez au plus un e-mail de ce type toutes les 30 minutes.',
      '',
      'L’équipe Marly',
    );
    const sujet =
      totalMessages > 0 && c.relances.length > 0
        ? 'Marly · message et pièces attendus par votre cabinet'
        : totalMessages > 0
          ? 'Marly · votre cabinet vous a écrit'
          : 'Marly · votre cabinet attend des pièces';
    return { sujet, texte: lignes.join('\n') };
  }

  // Le cabinet : tutoiement
  private pourCabinet(
    qui: Destinataire,
    c: Contenu,
  ): { sujet: string; texte: string } {
    const lignes = [
      `Bonjour ${qui.nom},`,
      '',
      'Tes clients t’ont écrit dans Marly :',
    ];
    for (const m of c.messages.values()) {
      lignes.push(
        `- ${m.raisonSociale} : ${m.nombre} message${m.nombre > 1 ? 's' : ''}`,
      );
    }
    lignes.push(
      '',
      `Lire et répondre : ${this.urlPublique}/messages`,
      '',
      'Tu reçois au plus un e-mail de ce type toutes les 30 minutes.',
      '',
      'L’équipe Marly',
    );
    const clients = c.messages.size;
    return {
      sujet:
        clients > 1
          ? `Marly · ${clients} clients t’ont écrit`
          : `Marly · ${[...c.messages.values()][0].raisonSociale} t’a écrit`,
      texte: lignes.join('\n'),
    };
  }
}
