// src/lib/meCheck.ts
import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";



export function useCAMAuthCheck() {
  const router = useRouter();
  const { slug } = useParams() as { slug: string };

  useEffect(() => {
    const check = async () => {
      try {
        const me = await fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, {
          credentials: "include",
        });

        if (!me.ok) return router.push(`/boutique/${slug}/login-client`);

        const user = await me.json();
        if (user.slug !== slug) {
          router.push(`/boutique/${slug}/login-client`);
        }
      } catch {
        router.push(`/boutique/${slug}/login-client`);
      }
    };
    check();
  }, [slug, router]);
}
