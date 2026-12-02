import type { ReactNode, SVGProps } from "react";

type Props = SVGProps<SVGSVGElement>;

function Trait({ children, ...props }: Props & { children: ReactNode }) {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconeTableau(props: Props) {
  return (
    <Trait {...props}>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </Trait>
  );
}

export function IconeValider(props: Props) {
  return (
    <Trait {...props}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M9 15l2 2 4-4" />
    </Trait>
  );
}

export function IconeDossiers(props: Props) {
  return (
    <Trait {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </Trait>
  );
}

export function IconeExport(props: Props) {
  return (
    <Trait {...props}>
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </Trait>
  );
}

export function IconeEquipe(props: Props) {
  return (
    <Trait {...props}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7" />
      <path d="M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
    </Trait>
  );
}

export function IconePlus(props: Props) {
  return (
    <Trait strokeWidth={2.4} {...props}>
      <path d="M12 5v14M5 12h14" />
    </Trait>
  );
}

export function IconeSortie(props: Props) {
  return (
    <Trait {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </Trait>
  );
}

// Le monogramme Marly ; « inverse » le cercle d'un filet blanc pour les fonds bleu nuit
export function Monogramme({ taille = 36, inverse = false }: { taille?: number; inverse?: boolean }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 64 64" aria-hidden="true">
      {inverse ? (
        <rect x="1" y="1" width="62" height="62" rx="16" fill="#10294A" stroke="#FFFFFF" strokeWidth="2" />
      ) : (
        <rect width="64" height="64" rx="16" fill="#10294A" />
      )}
      <path
        d="M16 46V31a8 8 0 0 1 16 0v15M32 31a8 8 0 0 1 16 0v15"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="15" r="5" fill="#2BB673" />
    </svg>
  );
}


export function IconeAppareil(props: Props) {
  return (
    <Trait {...props}>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </Trait>
  );
}

export function IconePiece(props: Props) {
  return (
    <Trait {...props}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8M8 17h5" />
    </Trait>
  );
}

export function IconeProfil(props: Props) {
  return (
    <Trait {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Trait>
  );
}

export function IconeHorloge(props: Props) {
  return (
    <Trait {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </Trait>
  );
}

export function IconeCheck(props: Props) {
  return (
    <Trait strokeWidth={2.4} {...props}>
      <path d="M20 6L9 17l-5-5" />
    </Trait>
  );
}

export function IconeHorsLigne(props: Props) {
  return (
    <Trait {...props}>
      <path d="M2 8.8a15 15 0 0 1 20 0" />
      <path d="M5 12.5a10 10 0 0 1 14 0" />
      <path d="M8.5 16a5 5 0 0 1 7 0" />
      <path d="M3 3l18 18" />
    </Trait>
  );
}

export function IconeRetour(props: Props) {
  return (
    <Trait {...props}>
      <path d="M15 18l-6-6 6-6" />
    </Trait>
  );
}

export function IconeEnvoyer(props: Props) {
  return (
    <Trait {...props}>
      <path d="M22 2L11 13" />
      <path d="M22 2l-7 20-4-9-9-4z" />
    </Trait>
  );
}


export function IconeLune(props: Props) {
  return (
    <Trait {...props}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </Trait>
  );
}

export function IconeSoleil(props: Props) {
  return (
    <Trait {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Trait>
  );
}
export function IconeCompta(props: Props) {
  return (
    <Trait {...props}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" />
      <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
      <path d="M9 7h7M9 11h5" />
    </Trait>
  );
}
export function IconeStock(props: Props) {
  return (
    <Trait {...props}>
      <path d="M21 8l-9-5-9 5 9 5 9-5z" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </Trait>
  );
}
export function IconeCaisse(props: Props) {
  return (
    <Trait {...props}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M7 7V4h10v3" />
      <path d="M7 12h4M7 16h2M15 12h2M15 16h2" />
    </Trait>
  );
}
export function IconeAccueil(props: Props) {
  return (
    <Trait {...props}>
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </Trait>
  );
}

export function IconeAchats(props: Props) {
  return (
    <Trait {...props}>
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 8H6" />
    </Trait>
  );
}

export function IconeMessage(props: Props) {
  return (
    <Trait {...props}>
      <path d="M21 12a8 8 0 0 1-11.8 7L4 20.5l1.5-4.6A8 8 0 1 1 21 12z" />
    </Trait>
  );
}
