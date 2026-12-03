import Link from "next/link";

// Petits liens vers les textes juridiques, sous les formulaires de connexion et d'inscription
export function LiensLegaux() {
  return (
    <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[12px] text-muted">
      <Link href="/conditions" className="underline">Conditions d&apos;utilisation</Link>
      <Link href="/confidentialite" className="underline">Confidentialité</Link>
      <Link href="/mentions-legales" className="underline">Mentions légales</Link>
    </p>
  );
}