// src/lib/meCheck.ts
import { useEffect } from "react";
import { useRouter } from "next/navigation";



export function useCAMAuthCheck() {
  const router = useRouter();
  const slug = process.env.NEXT_PUBLIC_BOUTIQUE_SLUG as string;

  useEffect(() => {
    const check = async () => {
      try {
        const me = await fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, {
          credentials: "include",
        });

        if (!me.ok) return router.push(`/login-client`);

        const user = await me.json();
        if (user.slug !== slug) {
          router.push(`/login-client`);
        }
      } catch {
        router.push(`/login-client`);
      }
    };
    check();
  }, [slug, router]);
}
