import Link from "next/link";
import type { ReactNode } from "react";
import { EDITEUR } from "@/lib/editeur";
import { Monogramme } from "./icones";

// Cadre des pages publiques : accueil, conditions, confidentialité, mentions légales
export function CadrePublic({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-page text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1080px] items-center justify-between gap-4 px-5 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <Monogramme taille={34} />
            <span className="text-xl font-bold text-heading">Marly</span>
          </Link>
          <nav aria-label="Compte" className="flex items-center gap-2">
            <Link href="/connexion" className="flex h-10 items-center rounded-xl px-3 text-sm font-medium hover:bg-survol">
              Se connecter
            </Link>
            <Link
              href="/inscription"
              className="flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover"
            >
              Créer un compte
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-10 px-5 py-10">{children}</main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-sm text-muted">
          <span>Marly · comptabilité connectée pour cabinets et PME au Cameroun</span>
          <nav aria-label="Informations légales" className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/conditions" className="underline">Conditions d&apos;utilisation</Link>
            <Link href="/confidentialite" className="underline">Confidentialité</Link>
            <Link href="/mentions-legales" className="underline">Mentions légales</Link>
            <a href={`mailto:${EDITEUR.contact}`} className="underline">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

// Mise en page commune des textes juridiques
export function TexteJuridique({ titre, maj, children }: { titre: string; maj: string; children: ReactNode }) {
  return (
    <article className="mx-auto flex w-full max-w-[760px] flex-col gap-5 text-[15px] leading-[24px] [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-heading [&_li]:ml-5 [&_li]:list-disc [&_a]:text-link [&_a]:underline">
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">{titre}</h1>
        <p className="text-sm text-muted">Version en vigueur au {maj}</p>
      </header>
      {children}
    </article>
  );
}