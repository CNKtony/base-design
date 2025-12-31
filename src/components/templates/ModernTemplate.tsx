// src/components/templates/ModernTemplate.tsx
"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import Masonry from "react-masonry-css";
import { useImageLoader } from "@/hooks/useImageLoader";
import { useBoutiqueAuth } from "@/hooks/useBoutiqueAuth";
import NotificationButton from "@/components/ClientNotificationButton"

interface Produit {
  id: number;
  nom: string;
  description: string;
  prix: number;
  devise: string;
  image_url: string;
}

interface Boutique {
  nom_boutique: string;
  slogan?: string;
  slug: string;
}

export default function ModernTemplate({
  boutique,
  produits,
}: {
  boutique: Boutique;
  produits: Produit[];
}) {
  const router = useRouter();
  const { slug } = useParams() as { slug: string };

  const { isAuth, ensureAuth } =
    useBoutiqueAuth(slug);

  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [quantites, setQuantites] = useState<Record<number, number>>({});

  const commander = async (p: Produit) => {
    const ok = await ensureAuth();
    if (!ok) return;

    const quantite = quantites[p.id] ?? 1;
    if (quantite < 1) return;

    setLoadingId(p.id);
    try {
      const res = await fetch(`/api/proxy/api/commandes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produit_id: p.id, quantite }),
      });
      if (!res.ok) throw new Error("Erreur commande");
      toast.success("✅ Commande envoyée !");
      setQuantites((q) => ({ ...q, [p.id]: 1 }));
    } catch (e) {
      console.error(e);
      toast.error("❌ Impossible de passer la commande");
    } finally {
      setLoadingId(null);
    }
  };

  const setQuantity = (id: number, value: number) =>
    setQuantites((q) => ({ ...q, [id]: Math.max(1, value) }));

  const handleContactClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    const ok = await ensureAuth();
    if (ok) router.push(`/contact/${boutique.slug}`);
  };

  const goToMesCommandes = () => {
    router.push(`/mes-commandes/${boutique.slug}`);
  };

  const breakpointColumnsObj = {
    default: 4,
    1280: 3,
    900: 2,
    600: 1,
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 to-gray-900 text-white font-sans">
      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-gray-950/80 backdrop-blur border-b border-gray-800 p-6 shadow-lg">
      {isAuth && (
               <NotificationButton />
               )}
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-extrabold text-indigo-500">
              {boutique.nom_boutique}
            </h1>
            {boutique.slogan && (
              <p className="text-sm text-gray-400 italic mt-1">{boutique.slogan}</p>
            )}
          </div>
          {isAuth && (
            <button
              onClick={goToMesCommandes}
              className="bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white px-5 py-2 rounded-full shadow-lg transition-all text-sm font-semibold"
            >
              🧾 Mes commandes
            </button>
          )}
        </div>
      </header>

      {/* CONTACT */}
      <div className="text-center mt-8">
        <a
          href="#"
          onClick={handleContactClick}
          className="inline-block bg-indigo-700 hover:bg-indigo-600 text-white px-8 py-3 rounded-full font-medium shadow-xl hover:scale-105 transition transform"
        >
          📞 Contacter la boutique
        </a>
      </div>

      {/* CATALOGUE */}
      <main className="max-w-7xl mx-auto py-16 px-6">
        <h2 className="text-3xl font-bold mb-12 text-center border-b border-gray-800 pb-4">
          🛍️ Produits disponibles
        </h2>

        <Masonry
          breakpointCols={breakpointColumnsObj}
          className="flex gap-6"
          columnClassName="space-y-6"
        >
          {produits.map((p) => (
            <ProductCardPinterest
              key={p.id}
              p={p}
              quantites={quantites}
              setQuantity={setQuantity}
              commander={commander}
              loadingId={loadingId}
            />
          ))}
        </Masonry>
      </main>

      {/* FOOTER */}
      <footer className="mt-20 p-6 text-center text-sm text-gray-500 border-t border-gray-800">
        <p>
          © {new Date().getFullYear()} {boutique.nom_boutique}. Tous droits réservés.
        </p>
      </footer>
    </div>
  );
}

/* ------------------ PRODUCT CARD ------------------ */
function ProductCardPinterest({ p, quantites, setQuantity, commander, loadingId }: any) {
  const loaded = useImageLoader(p.image_url);

  return (
    <div className="bg-gradient-to-br from-gray-900 to-gray-950 border border-gray-800 rounded-2xl shadow-md hover:shadow-indigo-500/20 transition-all duration-300 p-4 animate-fadeIn cursor-pointer">
      <div className="relative w-full overflow-hidden rounded-xl mb-4 bg-gray-800">
        <img
          src={p.image_url}
          alt={p.nom}
          className={`w-full h-auto transition-all duration-700 ease-out ${
            loaded ? "opacity-100 blur-0 scale-100" : "opacity-70 blur-md scale-105"
          }`}
          loading="lazy"
        />
      </div>

      <h3 className="font-bold text-indigo-400">{p.nom}</h3>
      <p className="text-gray-600 whitespace-pre-wrap break-words">{p.description}</p>
      <p className="text-lg font-semibold text-indigo-500 mt-2">
        {p.prix} {p.devise === "USD" ? "$" : "FC"}
      </p>

      <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setQuantity(p.id, (quantites[p.id] || 1) - 1)}
            className="w-8 h-8 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full flex items-center justify-center text-lg shadow-sm shadow-indigo-700/30"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            value={quantites[p.id] || 1}
            onChange={(e) => setQuantity(p.id, parseInt(e.target.value) || 1)}
            className="w-14 text-center bg-gray-800 border border-gray-700 rounded-md px-2 py-1 text-sm text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />
          <button
            onClick={() => setQuantity(p.id, (quantites[p.id] || 1) + 1)}
            className="w-8 h-8 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full flex items-center justify-center text-lg shadow-sm shadow-indigo-700/30"
          >
            +
          </button>
        </div>

        <button
          onClick={() => commander(p)}
          disabled={loadingId === p.id}
          className="w-full sm:w-auto bg-indigo-700 hover:bg-indigo-600 text-white py-2 px-4 rounded-full transition disabled:opacity-50 text-sm font-semibold shadow-md shadow-indigo-800/20"
        >
          {loadingId === p.id ? "⏳ En cours…" : "🛒 Commander"}
        </button>
      </div>
    </div>
  );
}
