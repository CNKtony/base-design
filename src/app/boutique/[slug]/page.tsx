// app/boutique/[slug]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import MinimalTemplate from "@/components/templates/MinimalTemplate";
import ColorfulTemplate from "@/components/templates/ColorfulTemplate";
import ModernTemplate from "@/components/templates/ModernTemplate";




export default function PublicSitePage() {
  const { slug } = useParams() as { slug: string };
  const [boutique, setBoutique] = useState<Boutique | null>(null);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [error, setError] = useState(false);

  interface Boutique {
    id: number;
    nom_boutique: string;
    slogan?: string;
    slug: string;
    template: string;
  }

  interface Produit {
    id: number;
    nom: string;
    description: string;
    prix: number;
    devise: string;
    image_url: string;
  }
  useEffect(() => {
    if (!slug) return;

    const fetchData = async () => {
      try {
        const [boutiqueRes, produitsRes] = await Promise.all([
          fetch(`/api/proxy/api/public/boutique/${slug}`, {
            cache: "no-store",
          }),
          fetch(`/api/proxy/api/public/produits/${slug}`, {
            cache: "no-store",
          }),
        ]);

        if (!boutiqueRes.ok || !produitsRes.ok) {
          setError(true);
          return;
        }

        const boutiqueData = await boutiqueRes.json();
        const produitsData = await produitsRes.json();
        setBoutique(boutiqueData);
        setProduits(produitsData);
      } catch (e) {
        console.error("Erreur lors du chargement :", e);
        setError(true);
      }
    };

    fetchData();
  }, [slug]);

  if (error) return <div>Erreur ou boutique introuvable</div>;
  if (!boutique) return <div>Chargement...</div>;

  switch (boutique.template) {
    case "minimal":
      return <MinimalTemplate boutique={boutique} produits={produits} />;
    case "colorful":
      return (
        <ColorfulTemplate
          boutique={{ ...boutique, slug }}
          produits={produits}
        />
      );
    case "modern":
      return <ModernTemplate boutique={boutique} produits={produits} />;
    default:
      return (
        <div className="min-h-screen flex items-center justify-center text-red-600">
          Template inconnu
        </div>
      );
  }
}
