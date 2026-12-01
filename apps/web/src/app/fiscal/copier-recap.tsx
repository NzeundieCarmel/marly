"use client";

import { useState } from "react";

export function CopierRecap({ texte, className }: { texte: string; className: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(texte).then(() => setCopie(true));
      }}
      className={className}
    >
      {copie ? "Récapitulatif copié" : "Copier le récapitulatif"}
    </button>
  );
}