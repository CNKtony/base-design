"use client";

import { useEffect } from "react";

interface BoutiqueData {
  nom_boutique: string;
  slogan?: string;
  logo_url?: string;
}

const SLUG = process.env.NEXT_PUBLIC_BOUTIQUE_SLUG as string;

export default function HeadManager() {
  useEffect(() => {
    if (!SLUG) {
      console.error("NEXT_PUBLIC_BOUTIQUE_SLUG manquant");
      return;
    }

    fetch(`/api/proxy/api/public/boutique/${SLUG}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BoutiqueData | null) => {
        if (!data) return;

        /* -------- TITLE -------- */
        document.title = data.nom_boutique;

        /* -------- META / ICONS -------- */
        if (data.logo_url) {
          updateOrCreateLink("icon", data.logo_url);
          updateOrCreateLink("apple-touch-icon", data.logo_url);
          updateOrCreateMeta("og:image", data.logo_url);
          updateOrCreateMeta("twitter:image", data.logo_url);
        }

        if (data.slogan) {
          updateOrCreateMeta("description", data.slogan);
          updateOrCreateMeta("og:description", data.slogan);
          updateOrCreateMeta("twitter:description", data.slogan);
        }

        updateOrCreateMeta("og:title", data.nom_boutique);
        updateOrCreateMeta("twitter:title", data.nom_boutique);

        /* -------- MANIFEST DYNAMIQUE -------- */
        const manifest = {
          name: data.nom_boutique,
          short_name: data.nom_boutique,
          description: data.slogan || "",
          start_url: "/",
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

        const manifestBlob = new Blob([JSON.stringify(manifest)], {
          type: "application/manifest+json",
        });

        const manifestURL = URL.createObjectURL(manifestBlob);

        let manifestLink =
          document.querySelector<HTMLLinkElement>('link[rel="manifest"]');

        if (!manifestLink) {
          manifestLink = document.createElement("link");
          manifestLink.rel = "manifest";
          document.head.appendChild(manifestLink);
        }

        manifestLink.href = manifestURL;
      })
      .catch((e) => console.error("HeadManager error:", e));
  }, []);

  return null;
}

/* ---------------- HELPERS ---------------- */
function updateOrCreateLink(rel: string, href: string) {
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
}

function updateOrCreateMeta(name: string, content: string) {
  let meta = document.querySelector<HTMLMetaElement>(
    `meta[property="${name}"], meta[name="${name}"]`
  );

  if (!meta) {
    meta = document.createElement("meta");
    if (name.startsWith("og:")) meta.setAttribute("property", name);
    else meta.setAttribute("name", name);
    document.head.appendChild(meta);
  }

  meta.content = content;
}
