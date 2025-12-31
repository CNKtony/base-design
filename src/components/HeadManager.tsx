"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";

interface BoutiqueData {
  nom_boutique: string;
  slogan?: string;
  logo_url?: string;
}

export default function HeadManager() {
  const params = useParams() as { slug?: string };

  useEffect(() => {
    if (!params?.slug) return;

    // 🔹 Charger les données de la boutique depuis ton vrai backend
    fetch(`/api/proxy/api/public/boutique/${params.slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BoutiqueData | null) => {
        if (!data) return;

        // 🧭 Mise à jour du titre
        document.title = data.nom_boutique;

        // 🧩 Logo & meta
        if (data.logo_url) {
          updateOrCreateLink("icon", data.logo_url);
          updateOrCreateLink("apple-touch-icon", data.logo_url);
          updateOrCreateMeta("og:image", data.logo_url);
          updateOrCreateMeta("twitter:image", data.logo_url);
        }

        if (data.slogan) {
          updateOrCreateMeta("description", data.slogan);
        }

        // ⚡ Génération dynamique du manifest.json à partir des données backend
        const manifest = {
          name: data.nom_boutique,
          short_name: data.nom_boutique,
          description: data.slogan || "",
          start_url: `/boutique/${params.slug}`,
          display: "standalone",
          background_color: "#ffffff",
          theme_color: "#ffffff",
          icons: data.logo_url
            ? [
                {
                  src: data.logo_url,
                  sizes: "512x512",
                  type: "image/png",
                },
              ]
            : [],
        };

        // ✅ Création d’un blob et injection du manifest dans le <head>
        const manifestBlob = new Blob([JSON.stringify(manifest)], {
          type: "application/manifest+json",
        });
        const manifestURL = URL.createObjectURL(manifestBlob);

        let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
        if (!manifestLink) {
          manifestLink = document.createElement("link") as HTMLLinkElement;
          manifestLink.rel = "manifest";
          document.head.appendChild(manifestLink);
        }
        manifestLink.href = manifestURL;
      });
  }, [params?.slug]);

  const updateOrCreateLink = (rel: string, href: string) => {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement("link") as HTMLLinkElement;
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
  };

  const updateOrCreateMeta = (name: string, content: string) => {
    let meta = document.querySelector<HTMLMetaElement>(
      `meta[property="${name}"], meta[name="${name}"]`
    );
    if (!meta) {
      meta = document.createElement("meta") as HTMLMetaElement;
      if (name.startsWith("og:")) meta.setAttribute("property", name);
      else meta.setAttribute("name", name);
      document.head.appendChild(meta);
    }
    meta.content = content;
  };

  return null;
}