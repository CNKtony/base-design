// src/components/templates/ColorfulTemplate.tsx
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
  id: number;
  nom_boutique: string;
  slogan?: string;
  slug: string;
}

export default function ColorfulTemplate({
  boutique,
  produits,
}: {
  boutique: Boutique;
  produits: Produit[];
}) {
  const router = useRouter();
  const { slug } = useParams() as { slug: string };

  const { isAuth, ensureAuth  } =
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
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-indigo-50 to-purple-100 text-gray-900">
      {/* HEADER */}
      <header className="text-center py-8 px-4 relative">
        {isAuth && (
         <NotificationButton />
         )}
        <h1 className="text-2xl sm:text-4xl font-extrabold text-indigo-700">
          {boutique.nom_boutique}
        </h1>
        {boutique.slogan && (
          <p className="mt-2 text-sm sm:text-lg italic text-indigo-500">
            {boutique.slogan}
          </p>
        )}

        {isAuth && (
          <>
            {/* Mobile */}
            <div className="mt-4 sm:hidden">
              <button
                onClick={goToMesCommandes}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-full font-semibold shadow-md"
              >
                🧾 Mes commandes
              </button>
            </div>
            {/* Desktop */}
            <div className="hidden sm:block absolute top-6 right-6">
              <button
                onClick={goToMesCommandes}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-semibold shadow-md"
              >
                🧾 Mes commandes
              </button>
            </div>
          </>
        )}
      </header>

      {/* CONTACT */}
      <div className="text-center my-6 px-4">
        <button
          onClick={handleContactClick}
          className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:scale-105 active:scale-95 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-transform"
        >
          📞 Contacter la boutique
        </button>
      </div>

      {/* PRODUITS */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h2 className="text-xl sm:text-3xl font-bold text-center text-indigo-700 mb-10">
          Nos produits disponibles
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

      <footer className="mt-16 py-6 text-center text-xs sm:text-sm text-gray-600">
        <p>© {new Date().getFullYear()} {boutique.nom_boutique}</p>
      </footer>
    </div>
  );
}

function ProductCardPinterest({ p, quantites, setQuantity, commander, loadingId }: any) {
  const loaded = useImageLoader(p.image_url);

  return (
    <div className="bg-white rounded-2xl shadow hover:shadow-lg transition-all duration-300 p-4 animate-fadeIn cursor-pointer">
      <div className="relative w-full overflow-hidden rounded-xl mb-4 bg-gray-100">
        <img
          src={p.image_url}
          alt={p.nom}
          className={`w-full h-auto transition-all duration-700 ease-out ${
            loaded ? "opacity-100 blur-0 scale-100" : "opacity-70 blur-md scale-105"
          }`}
          loading="lazy"
        />
      </div>

      <h3 className="font-bold text-indigo-800">{p.nom}</h3>
      <p className="text-gray-600 whitespace-pre-wrap break-words">{p.description}</p>
      <p className="text-lg font-semibold text-indigo-600 mt-2">
        {p.prix} {p.devise === "USD" ? "$" : "FC"}
      </p>

      <div className="mt-3 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setQuantity(p.id, (quantites[p.id] || 1) - 1)}
            className="w-8 h-8 bg-indigo-500 hover:bg-indigo-600 text-white rounded-full flex items-center justify-center text-lg"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            value={quantites[p.id] || 1}
            onChange={(e) => setQuantity(p.id, parseInt(e.target.value) || 1)}
            className="w-14 text-center border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-400"
          />
          <button
            onClick={() => setQuantity(p.id, (quantites[p.id] || 1) + 1)}
            className="w-8 h-8 bg-indigo-500 hover:bg-indigo-600 text-white rounded-full flex items-center justify-center text-lg"
          >
            +
          </button>
        </div>

        <button
          onClick={() => commander(p)}
          disabled={loadingId === p.id}
          className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-full transition disabled:opacity-50 text-sm font-semibold"
        >
          {loadingId === p.id ? "⏳ En cours…" : "🛒 Commander"}
        </button>
      </div>
    </div>
  );
}