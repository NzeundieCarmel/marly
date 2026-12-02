"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Relit la page toutes les 20 secondes tant qu'elle est visible : les nouveaux messages apparaissent seuls
export function RafraichirAuto({ secondes = 20 }: { secondes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, secondes * 1000);
    return () => clearInterval(id);
  }, [router, secondes]);
  return null;
}