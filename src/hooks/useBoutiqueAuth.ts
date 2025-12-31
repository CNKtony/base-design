"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/**
 * Hook pour gérer toute la logique d'authentification et de lien client-boutique.
 * Gère :
 *  - Vérification si le client est authentifié
 *  - Vérification si le client est déjà lié à la boutique
 *  - S’abonner automatiquement à une boutique
 *  - Rediriger vers la page de login client si nécessaire
 */
export function useBoutiqueAuth(slug: string) {
  const router = useRouter();

  const [isAuth, setIsAuth] = useState(false);

  useEffect(() => {
    if (!slug) return;

    fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, {
      credentials: "include",
    })
      .then((r) => setIsAuth(r.ok))
      .catch(() => setIsAuth(false));
  }, [slug]);

  const ensureAuth = async () => {
    if (isAuth) return true;

    try {
      const res = await fetch(
        `/api/proxy/api/clients/auth/auto-link?slug=${slug}`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      if (res.ok) {
        setIsAuth(true);
        return true;
      }
    } catch {}

    router.push(`/boutique/${slug}/signup-client`);
    return false;
  };

  return { isAuth, ensureAuth };
}

