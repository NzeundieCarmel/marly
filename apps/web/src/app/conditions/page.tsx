import Link from "next/link";
import type { Metadata } from "next";
import { CadrePublic, TexteJuridique } from "@/components/cadre-public";
import { DATE_CONDITIONS, EDITEUR } from "@/lib/editeur";

export const metadata: Metadata = { title: "Conditions d'utilisation · Marly" };

export default function PageConditions() {
  return (
    <CadrePublic>
      <TexteJuridique titre="Conditions d'utilisation" maj={DATE_CONDITIONS}>
        <p>
          Ces conditions encadrent l&apos;utilisation de Marly, service en ligne publié par {EDITEUR.nom}, {EDITEUR.statut} ({EDITEUR.pays}),
          accessible sur {EDITEUR.site}. Créer un compte vaut acceptation de ces conditions et de la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>

        <h2>1. Le service</h2>
        <p>
          Marly aide les cabinets comptables et les entreprises qu&apos;ils suivent à échanger les pièces comptables, tenir la
          comptabilité selon le référentiel SYSCOHADA, suivre les obligations fiscales et sociales, établir des factures, des
          bulletins de paie et des états financiers, et communiquer entre eux.
        </p>
        <p>
          Marly est un outil d&apos;aide. Les écritures proposées, les montants de TVA, d&apos;impôts, de cotisations et de paie, les
          échéances et les documents préremplis doivent être vérifiés par l&apos;utilisateur ou par son comptable avant tout dépôt
          ou paiement. Marly ne remplace pas un expert-comptable et ne dépose aucune déclaration à la place de l&apos;utilisateur.
        </p>

        <h2>2. Les comptes</h2>
        <ul>
          <li>Un cabinet crée son compte, invite ses collaborateurs et les entreprises qu&apos;il suit.</li>
          <li>Une entreprise peut créer son propre espace, puis le rattacher à un cabinet de son choix.</li>
          <li>Chaque personne utilise son propre accès. Elle garde son mot de passe secret et prévient Marly de tout usage frauduleux.</li>
          <li>Le cabinet décide qui accède aux dossiers de ses clients et reste responsable des accès qu&apos;il donne.</li>
        </ul>

        <h2>3. Les données de l&apos;utilisateur</h2>
        <p>
          Les pièces, écritures, factures, bulletins et documents saisis dans Marly restent la propriété du cabinet ou de
          l&apos;entreprise concernée. Marly les traite uniquement pour fournir le service, selon la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>. L&apos;utilisateur peut demander à tout moment
          une copie de ses données ou leur suppression, sous réserve des durées de conservation imposées par la loi.
        </p>

        <h2>4. Engagements de l&apos;utilisateur</h2>
        <ul>
          <li>Saisir des informations exactes et disposer des droits nécessaires sur les documents envoyés.</li>
          <li>Ne pas utiliser Marly à des fins illégales, ni tenter d&apos;accéder aux données d&apos;autres utilisateurs.</li>
          <li>Informer les personnes dont il transmet les données (salariés, clients, fournisseurs) de leur traitement dans Marly.</li>
        </ul>

        <h2>5. Prix</h2>
        <p>
          Marly est gratuit pendant la phase de lancement, sans engagement. Les tarifs seront annoncés au moins un mois avant
          leur entrée en vigueur ; l&apos;utilisateur pourra alors poursuivre ou fermer son compte et récupérer ses données.
        </p>

        <h2>6. Disponibilité et responsabilité</h2>
        <p>
          Marly fait de son mieux pour que le service reste disponible et que les données soient sauvegardées chaque nuit.
          Des interruptions peuvent survenir pour maintenance ou en cas d&apos;incident. Marly ne peut être tenu responsable
          d&apos;une décision, d&apos;une déclaration ou d&apos;un paiement fait sans vérification des informations produites par le
          service, ni des pertes indirectes.
        </p>

        <h2>7. Suspension et fermeture</h2>
        <p>
          L&apos;utilisateur peut fermer son compte à tout moment en écrivant à <a href={`mailto:${EDITEUR.contact}`}>{EDITEUR.contact}</a>.
          Marly peut suspendre un accès en cas d&apos;usage frauduleux ou contraire à ces conditions, après en avoir informé
          l&apos;utilisateur sauf urgence.
        </p>

        <h2>8. Modification des conditions</h2>
        <p>
          Ces conditions peuvent évoluer. Toute modification importante est annoncée aux utilisateurs avant son entrée en
          vigueur ; la date de la version en vigueur figure en haut de cette page.
        </p>

        <h2>9. Droit applicable</h2>
        <p>
          Ces conditions sont soumises au droit camerounais. En cas de désaccord, une solution amiable est recherchée en
          priorité ; à défaut, les juridictions compétentes du Cameroun sont saisies.
        </p>

        <h2>10. Contact</h2>
        <p>
          Pour toute question : <a href={`mailto:${EDITEUR.contact}`}>{EDITEUR.contact}</a>.
        </p>
      </TexteJuridique>
    </CadrePublic>
  );
}