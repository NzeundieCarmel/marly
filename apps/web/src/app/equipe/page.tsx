import Link from "next/link";
import { Suspense } from "react";
import { lireAcces, lireProfil } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { DeconnexionPartout } from "@/components/deconnexion-partout";
import { GestionAcces } from "@/components/gestion-acces";

async function ContenuEquipe() {
  const [profil, acces] = await Promise.all([lireProfil(), lireAcces()]);

  return (
    <CadreCabinet actif="equipe">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">{profil.cabinet}</span>
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Équipe du cabinet</h1>
        {profil.role === "RESPONSABLE" && (
          <Link href="/equipe/journal" className="self-start py-1 text-sm font-bold text-link underline">
            Journal d&apos;activité
          </Link>
        )}
        <Link href="/equipe/cabinet" className="self-start py-1 text-sm font-bold text-link underline">
          Coordonnées du cabinet
        </Link>
      </div>
      <div className="max-w-3xl">
        <GestionAcces
          titre="Collaborateurs"
          role="COMPTABLE"
          dossierId={null}
          nomCabinet={profil.cabinet}
          membres={acces.membres}
          invitations={acces.invitations}
          peutInviter={profil.role === "RESPONSABLE"}
        />
      </div>

      <section aria-labelledby="titre-securite" className="flex max-w-3xl flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-securite" className="text-lg font-bold">Sécurité de ton compte</h2>
        <DeconnexionPartout retour="/equipe" tutoiement />
      </section>
    </CadreCabinet>
  );
}

export default function PageEquipe() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement de l&apos;équipe…</p>}>
      <ContenuEquipe />
    </Suspense>
  );
}