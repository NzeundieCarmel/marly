import type { Metadata } from "next";
import { CadrePublic, TexteJuridique } from "@/components/cadre-public";
import { DATE_CONDITIONS, EDITEUR, ENVOI_EMAILS, HEBERGEUR } from "@/lib/editeur";

export const metadata: Metadata = { title: "Politique de confidentialité · Marly" };

export default function PageConfidentialite() {
  return (
    <CadrePublic>
      <TexteJuridique titre="Politique de confidentialité" maj={DATE_CONDITIONS}>
        <p>
          Cette politique explique quelles données Marly traite, pourquoi, combien de temps et avec qui, conformément à la loi
          n° 2024/017 du 23 décembre 2024 portant protection des données à caractère personnel au Cameroun.
        </p>

        <h2>1. Qui est responsable</h2>
        <ul>
          <li>
            <strong>Pour les comptes utilisateurs</strong> (nom, e-mail, téléphone, connexions) : {EDITEUR.nom}, éditeur de Marly,
            est responsable du traitement.
          </li>
          <li>
            <strong>Pour le contenu des dossiers</strong> (pièces, écritures, factures, salariés, bulletins) : le cabinet ou
            l&apos;entreprise qui les saisit est responsable du traitement ; Marly agit comme sous-traitant et ne les traite que
            pour fournir le service.
          </li>
        </ul>

        <h2>2. Les données traitées</h2>
        <ul>
          <li>Identité et contact : nom, adresse e-mail, numéro de téléphone, rôle dans le cabinet ou l&apos;entreprise.</li>
          <li>Données techniques : adresse IP et journal des actions sensibles (connexions, invitations, validations).</li>
          <li>Données comptables et commerciales : pièces justificatives, écritures, factures, devis, caisse, stock, clients et fournisseurs.</li>
          <li>Données sociales : salariés, numéro CNPS, salaires et bulletins de paie, saisis par le cabinet.</li>
          <li>Messages échangés entre le cabinet et l&apos;entreprise.</li>
        </ul>

        <h2>3. Pourquoi</h2>
        <ul>
          <li>Fournir le service demandé : exécution des conditions d&apos;utilisation.</li>
          <li>Sécuriser les comptes et prévenir les abus : intérêt légitime.</li>
          <li>Envoyer les e-mails utiles au service (codes, invitations, messages, relances) : exécution du service.</li>
          <li>Respecter les obligations comptables et fiscales qui s&apos;imposent aux utilisateurs.</li>
        </ul>
        <p>Marly ne vend aucune donnée et n&apos;affiche aucune publicité.</p>

        <h2>4. Combien de temps</h2>
        <ul>
          <li>Comptes : tant que le compte est actif, puis supprimés dans les 30 jours suivant sa fermeture.</li>
          <li>Documents comptables : tant que le cabinet ou l&apos;entreprise les conserve dans Marly ; il lui revient de les garder 10 ans comme l&apos;exige le droit OHADA, et Marly lui en remet une copie à la fermeture.</li>
          <li>Sauvegardes : effacées au bout de 14 jours.</li>
          <li>Journal des actions sensibles : tant que le compte du cabinet ou de l&apos;entreprise est actif.</li>
        </ul>

        <h2>5. Qui y a accès</h2>
        <ul>
          <li>Les membres du cabinet et de l&apos;entreprise, selon les accès donnés par le cabinet.</li>
          <li>{HEBERGEUR.nom}, {HEBERGEUR.adresse} : hébergement, {HEBERGEUR.lieu}.</li>
          <li>{ENVOI_EMAILS.nom}, {ENVOI_EMAILS.adresse} : envoi des e-mails (adresse du destinataire et contenu du message).</li>
        </ul>
        <p>
          Ces prestataires sont situés dans l&apos;Union européenne, où s&apos;applique le Règlement général sur la protection des
          données. Ce transfert hors du Cameroun est nécessaire au fonctionnement du service.
        </p>

        <h2>6. Sécurité</h2>
        <ul>
          <li>Connexion chiffrée (HTTPS) et mots de passe enregistrés sous forme hachée, jamais en clair.</li>
          <li>Accès cloisonnés : chaque entreprise ne voit que son dossier, chaque cabinet que ses clients.</li>
          <li>Sauvegarde de la base chaque nuit, avec un accès réservé à l&apos;administrateur du serveur.</li>
        </ul>

        <h2>7. Cookies</h2>
        <p>
          Marly utilise un seul cookie, indispensable : celui qui garde la session ouverte après la connexion. Le choix du thème
          clair ou sombre est gardé dans le navigateur. Aucun cookie publicitaire ni de mesure d&apos;audience.
        </p>

        <h2>8. Vos droits</h2>
        <p>
          Vous pouvez demander l&apos;accès à vos données, leur rectification, leur effacement, leur portabilité, ou vous opposer à
          leur traitement, en écrivant à <a href={`mailto:${EDITEUR.contact}`}>{EDITEUR.contact}</a>. Une réponse vous est
          apportée dans un délai d&apos;un mois. Pour les données d&apos;un dossier, nous transmettons la demande au cabinet ou à
          l&apos;entreprise responsable.
        </p>
        <p>
          Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir l&apos;Autorité de protection des données à
          caractère personnel (APDP) du Cameroun.
        </p>
      </TexteJuridique>
    </CadrePublic>
  );
}