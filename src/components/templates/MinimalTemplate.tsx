// src/components/templates/MinimalTemplate.tsx
"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Sparkles, Phone } from "lucide-react";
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

export default function MinimalTemplate({
  boutique,
  produits,
}: {
  boutique: Boutique;
  produits: Produit[];
}) {
  const router = useRouter();
  const { slug } = useParams() as { slug: string };

  // 🔗 Hook centralisé d’auth & liaison boutique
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

  const goToMesCommandes = () => router.push(`/mes-commandes/${boutique.slug}`);

  const breakpointColumnsObj = {
    default: 4,
    1280: 3,
    900: 2,
    600: 1,
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-gray-50 to-gray-100 text-gray-900">
      {/* HEADER */}
      <header className="p-4 sm:p-6 md:p-8 border-b border-gray-200 bg-white shadow-md relative text-center">
        {isAuth && (
                 <NotificationButton />
                 )}
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 flex justify-center items-center gap-2 flex-wrap">
          <Sparkles className="text-indigo-500 w-6 h-6 sm:w-7 sm:h-7" />
          {boutique.nom_boutique}
        </h1>
        {boutique.slogan && (
          <p className="text-sm sm:text-md text-gray-600 italic mt-1">
            {boutique.slogan}
          </p>
        )}

        {isAuth && (
          <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
            <button
              onClick={goToMesCommandes}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-md text-xs sm:text-sm font-semibold shadow"
            >
              🧾 Mes commandes
            </button>
          </div>
        )}
      </header>


      {/* 📞 CONTACT */}
      <div className="text-center mt-6 sm:mt-8 px-4">
        <a
          href="#"
          onClick={handleContactClick}
          className="inline-flex items-center justify-center gap-2 bg-black hover:bg-gray-800 text-white px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-sm sm:text-md font-semibold shadow-lg transition"
        >
          <Phone className="w-4 h-4" /> Contacter la boutique
        </a>
      </div>

      {/* 🛍️ PRODUITS */}
      <main className="max-w-7xl mx-auto py-10 sm:py-16 px-4 sm:px-6 md:px-8">
        <h2 className="text-xl sm:text-2xl font-bold mb-8 sm:mb-10 text-center text-gray-800">
          🛍️ Nos produits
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
      <footer className="border-t border-gray-200 p-4 sm:p-6 text-center text-xs sm:text-sm text-gray-500">
        © {new Date().getFullYear()} {boutique.nom_boutique} — Tous droits réservés.
      </footer>
    </div>
  );
}

/* ------------------ PRODUCT CARD ------------------ */
function ProductCardPinterest({
  p,
  quantites,
  setQuantity,
  commander,
  loadingId,
}: any) {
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
