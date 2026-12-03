import type { Metadata } from "next";
import { CadrePublic, TexteJuridique } from "@/components/cadre-public";
import { DATE_CONDITIONS, EDITEUR, ENVOI_EMAILS, HEBERGEUR } from "@/lib/editeur";

export const metadata: Metadata = { title: "Mentions légales · Marly" };

export default function PageMentionsLegales() {
  return (
    <CadrePublic>
      <TexteJuridique titre="Mentions légales" maj={DATE_CONDITIONS}>
        <h2>Éditeur</h2>
        <p>
          {EDITEUR.nom}, {EDITEUR.statut}, {EDITEUR.pays}.<br />
          Directeur de la publication : {EDITEUR.nom}.<br />
          Contact : <a href={`mailto:${EDITEUR.contact}`}>{EDITEUR.contact}</a>
        </p>

        <h2>Hébergement</h2>
        <p>
          {HEBERGEUR.nom}, {HEBERGEUR.adresse} ; {HEBERGEUR.lieu}.
        </p>

        <h2>Envoi des e-mails</h2>
        <p>
          {ENVOI_EMAILS.nom}, {ENVOI_EMAILS.adresse}.
        </p>

        <h2>Nom de domaine</h2>
        <p>marly-compta.com, enregistré auprès d&apos;OVHcloud.</p>

        <h2>Propriété</h2>
        <p>
          Le nom Marly, son logo et le logiciel sont la propriété de {EDITEUR.nom}. Les données saisies par les utilisateurs
          restent leur propriété.
        </p>
      </TexteJuridique>
    </CadrePublic>
  );
}