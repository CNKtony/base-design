"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const SLUG = process.env.NEXT_PUBLIC_BOUTIQUE_SLUG as string;

export function useBoutiqueAuth() {
  const router = useRouter();
  const [isAuth, setIsAuth] = useState(false);

  useEffect(() => {
    if (!SLUG) return;

    fetch(`/api/proxy/api/clients/auth/me?slug=${SLUG}`, {
      credentials: "include",
    })
      .then((r) => setIsAuth(r.ok))
      .catch(() => setIsAuth(false));
  }, []);

  const ensureAuth = async () => {
    if (isAuth) return true;

    try {
      const res = await fetch(
        `/api/proxy/api/clients/auth/auto-link?slug=${SLUG}`,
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

    router.push(`/boutique/signup-client`);
    return false;
  };

  return { isAuth, ensureAuth };
}

