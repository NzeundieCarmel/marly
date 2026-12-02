import type { ReactNode } from "react";
import { lireNonLusCabinet, lireProfil, lireTableauDeBord, listerRattachementsRecus } from "@/lib/api";
import { CoquilleCabinet, type Rubrique } from "./coquille-cabinet";

// Le cadre du cabinet, avec ses données : à placer dans un <Suspense>
export async function CadreCabinet({ actif, children }: { actif: Rubrique; children: ReactNode }) {
  const [profil, tableau, demandes, messages] = await Promise.all([
    lireProfil(),
    lireTableauDeBord(),
    listerRattachementsRecus(),
    lireNonLusCabinet(),
  ]);
  const lienAValider = tableau.premiereAValiderId
    ? `/pieces/${tableau.premiereAValiderId}`
    : "/dossiers?filtre=valider#dossiers";

  return (
    <CoquilleCabinet
      profil={profil}
      aValider={tableau.stats.aValider}
      demandes={demandes.length}
      lienAValider={lienAValider}
      messages={messages.nonLus}
      actif={actif}
    >
      {children}
    </CoquilleCabinet>
  );
}