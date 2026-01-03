"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Phone } from "lucide-react";
import Masonry from "react-masonry-css";
import { toast } from "sonner";

import { useBoutiqueAuth } from "@/hooks/useBoutiqueAuth";
import { useImageLoader } from "@/hooks/useImageLoader";
import NotificationButton from "@/components/ClientNotificationButton";

const SLUG = process.env.NEXT_PUBLIC_BOUTIQUE_SLUG as string;

/* ---------------- TYPES ---------------- */
interface Boutique {
  nom_boutique: string;
  slogan?: string;
  slug: string;
}

interface Produit {
  id: number;
  nom: string;
  description: string;
  prix: number;
  devise: string;
  image_url: string;
}

/* ---------------- PAGE ---------------- */
export default function BoutiquePage() {
  const router = useRouter();
  const { isAuth, ensureAuth } = useBoutiqueAuth();

  const [boutique, setBoutique] = useState<Boutique | null>(null);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [quantites, setQuantites] = useState<Record<number, number>>({});
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [error, setError] = useState(false);

  /* -------- FETCH DATA -------- */
  useEffect(() => {
    if (!SLUG) {
      console.error("NEXT_PUBLIC_BOUTIQUE_SLUG manquant");
      setError(true);
      return;
    }

    const load = async () => {
      try {
        const [b, p] = await Promise.all([
          fetch(`/api/proxy/api/public/boutique/${SLUG}`, { cache: "no-store" }),
          fetch(`/api/proxy/api/public/produits/${SLUG}`, { cache: "no-store" }),
        ]);

        if (!b.ok || !p.ok) {
          setError(true);
          return;
        }

        setBoutique(await b.json());
        setProduits(await p.json());
      } catch {
        setError(true);
      }
    };

    load();
  }, []);

  /* -------- ACTIONS -------- */
  const setQuantity = (id: number, value: number) =>
    setQuantites((q) => ({ ...q, [id]: Math.max(1, value) }));

  const commander = async (p: Produit) => {
    if (!(await ensureAuth())) return;

    const quantite = quantites[p.id] ?? 1;
    setLoadingId(p.id);

    try {
      const res = await fetch(`/api/proxy/api/commandes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produit_id: p.id, quantite }),
      });

      if (!res.ok) throw new Error();
      toast.success("✅ Commande envoyée !");
      setQuantites((q) => ({ ...q, [p.id]: 1 }));
    } catch {
      toast.error("❌ Erreur lors de la commande");
    } finally {
      setLoadingId(null);
    }
  };

  const goContact = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (await ensureAuth()) router.push(`/contact`);
  };

  const goMesCommandes = () => router.push(`/mes-commandes`);

  /* -------- UI STATES -------- */
  if (error) return <div>Erreur ou boutique introuvable</div>;
  if (!boutique) return <div>Chargement…</div>;

  const breakpointColumnsObj = {
    default: 4,
    1280: 3,
    900: 2,
    600: 1,
  };

  /* ---------------- RENDER ---------------- */
  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-gray-50 to-gray-100">
      {/* HEADER */}
      <header className="p-6 border-b bg-white shadow text-center relative">
        {isAuth && <NotificationButton />}

        <h1 className="text-3xl font-extrabold flex justify-center gap-2">
          <Sparkles className="text-indigo-500" />
          {boutique.nom_boutique}
        </h1>

        {boutique.slogan && (
          <p className="italic text-gray-600">{boutique.slogan}</p>
        )}

        {isAuth && (
          <button
            onClick={goMesCommandes}
            className="absolute right-6 top-6 bg-indigo-600 text-white px-4 py-2 rounded"
          >
            🧾 Mes commandes
          </button>
        )}
      </header>

      {/* CONTACT */}
      <div className="text-center mt-8">
        <a
          href="#"
          onClick={goContact}
          className="inline-flex gap-2 bg-black text-white px-6 py-3 rounded-full"
        >
          <Phone className="w-4 h-4" /> Contacter la boutique
        </a>
      </div>

      {/* PRODUITS */}
      <main className="max-w-7xl mx-auto py-16 px-6">
        <Masonry
          breakpointCols={breakpointColumnsObj}
          className="flex gap-6"
          columnClassName="space-y-6"
        >
          {produits.map((p) => (
            <ProductCard
              key={p.id}
              p={p}
              quantite={quantites[p.id] || 1}
              setQuantity={setQuantity}
              commander={commander}
              loading={loadingId === p.id}
            />
          ))}
        </Masonry>
      </main>
    </div>
  );
}

/* ---------------- PRODUCT CARD ---------------- */
function ProductCard({
  p,
  quantite,
  setQuantity,
  commander,
  loading,
}: any) {
  const loaded = useImageLoader(p.image_url);

  return (
    <div className="bg-white rounded-2xl shadow p-4">
      <img
        src={p.image_url}
        alt={p.nom}
        className={`rounded-xl mb-3 transition ${
          loaded ? "opacity-100" : "opacity-60 blur"
        }`}
      />

      <h3 className="font-bold">{p.nom}</h3>
      <p className="text-gray-600">{p.description}</p>
      <p className="text-indigo-600 font-semibold mt-2">
        {p.prix} {p.devise === "USD" ? "$" : "FC"}
      </p>

      <div className="flex items-center gap-2 mt-3">
        <button onClick={() => setQuantity(p.id, quantite - 1)}>−</button>
        <input
          value={quantite}
          type="number"
          min={1}
          onChange={(e) => setQuantity(p.id, +e.target.value)}
          className="w-14 text-center border"
        />
        <button onClick={() => setQuantity(p.id, quantite + 1)}>+</button>
      </div>

      <button
        onClick={() => commander(p)}
        disabled={loading}
        className="w-full mt-3 bg-indigo-600 text-white py-2 rounded"
      >
        {loading ? "⏳" : "🛒 Commander"}
      </button>
    </div>
  );
}
