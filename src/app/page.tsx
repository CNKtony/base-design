"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Masonry from "react-masonry-css";
import { useImageLoader } from "@/hooks/useImageLoader";

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 600);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  return isMobile;
}

export default function BoutiqueProduitsPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState("boutique");
  const [produits, setProduits] = useState<any[]>([]);
  const [filteredProduits, setFilteredProduits] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const observer = useRef<IntersectionObserver | null>(null);

  const loaderRef = useCallback(
    (node: HTMLDivElement) => {
      if (loading) return;
      if (observer.current) observer.current.disconnect();
      observer.current = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting && page < totalPages) {
            setTimeout(() => setPage((p) => p + 1), 400);
          }
        },
        { rootMargin: "400px", threshold: 0.1 }
      );
      if (node) observer.current.observe(node);
    },
    [loading, page, totalPages]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = query.trim().toLowerCase();
    if (!value) return;

    if (searchType === "boutique") {
      router.push(`/boutique/${value}`);
      return;
    }

    if (searchType === "produit") {
      const result = produits.filter((p) =>
        p.nom.toLowerCase().includes(value)
      );
      setFilteredProduits(result);
    }

    if (searchType === "categorie") {
      const result = produits.filter((p) =>
        p.categorie.toLowerCase().includes(value)
      );
      setFilteredProduits(result);
    }
  };

  const fetchProduits = (pageNum: number) => {
    setLoading(true);
    fetch(`/api/public/produits?page=${pageNum}&limit=6`)
      .then((res) => res.json())
      .then((data) => {
        const nouveaux = data.produits || [];
        setProduits((prev) => [...prev, ...nouveaux]);
        setFilteredProduits((prev) => [...prev, ...nouveaux]);
        setTotalPages(data.total_pages || 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProduits(page);
  }, [page]);

  const isMobile = useIsMobile();

  const breakpointColumnsObj = {
    default: 4,
    1280: 3,
    900: 2,
    600: 1,
  };

  useEffect(() => {
    if (!query.trim()) {
      setFilteredProduits(produits);
    }
  }, [query, produits]);

  return (
    <div className="min-h-screen bg-gray-50 py-10">
      {/* ✅ Barre de recherche modernisée */}
      <div className="flex justify-center mb-10 px-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white shadow-xl rounded-2xl p-4 w-full max-w-3xl flex flex-wrap gap-3 items-center border border-gray-200 hover:border-blue-400 transition-all duration-300"
        >
          <select
            value={searchType}
            onChange={(e) => setSearchType(e.target.value)}
            className="border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 text-gray-800 bg-gray-50 font-medium"
          >
            <option value="boutique">🏪 Boutique</option>
            <option value="produit">🛍️ Produit</option>
            <option value="categorie">📂 Catégorie</option>
          </select>

          <input
            type="text"
            placeholder={`Rechercher un ${searchType}...`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 border border-gray-300 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-gray-50 text-gray-900 placeholder-gray-500"
          />

          <button
            type="submit"
            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl hover:bg-blue-700 active:scale-95 transition font-semibold shadow-sm"
          >
            🔍 Rechercher
          </button>
        </form>
      </div>

      <h1 className="text-3xl font-bold text-center mb-10 text-gray-900">
        Tous les produits des boutiques
      </h1>

      {/* ✅ Grille produits */}
      <Masonry
        breakpointCols={breakpointColumnsObj}
        className="flex gap-6 max-w-7xl mx-auto px-4"
        columnClassName="space-y-6"
      >
        {filteredProduits.map((p) =>
          isMobile ? (
            <ProductCardMobile
              key={p.id}
              produit={p}
              onClick={() => router.push(`/boutique/${p.boutique_slug}`)}
            />
          ) : (
            <ProductCard
              key={p.id}
              produit={p}
              onClick={() => router.push(`/boutique/${p.boutique_slug}`)}
            />
          )
        )}
      </Masonry>

      <div ref={loaderRef} className="h-24" />

      {loading && (
        <div className="text-center mt-6 text-gray-500 animate-pulse">
          Chargement...
        </div>
      )}
    </div>
  );
}

// ✅ ProductCard Desktop améliorée
function ProductCard({ produit, onClick }: any) {
  const loaded = useImageLoader(produit.image_url);
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl shadow hover:shadow-2xl cursor-pointer transition p-4 border border-gray-100 hover:border-blue-200"
    >
      <div className="relative overflow-hidden rounded-xl mb-3">
        <img
          src={produit.image_url}
          alt={produit.nom}
          className={`w-full h-auto transition-all duration-500 ease-out ${
            loaded ? "opacity-100" : "opacity-70 blur-sm"
          }`}
          loading="lazy"
        />
      </div>
      <h2 className="text-lg font-semibold text-gray-900">{produit.nom}</h2>
      <p className="text-gray-700 text-sm mt-1 whitespace-pre-wrap break-words">{produit.description}</p>
      <div className="flex justify-between items-center mt-3">
        <p className="text-blue-600 font-bold">
          {produit.prix} {produit.devise === "USD" ? "$" : "FC"}
        </p>
        <p className="text-sm font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
          {produit.categorie}
        </p>
      </div>
      <div className="mt-2 text-xs text-gray-600">
        <span className="block font-medium">🏪 boutique {produit.boutique_nom}</span>
        {produit.adresse && <span className="block">📍 {produit.adresse}</span>}
      </div>
    </div>
  );
}

// ✅ ProductCard Mobile
function ProductCardMobile({ produit, onClick }: any) {
  const loaded = useImageLoader(produit.image_url);
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl shadow hover:shadow-xl cursor-pointer transition p-4 max-w-[500px] w-full mx-auto border border-gray-100 hover:border-blue-200"
    >
      <div className="relative overflow-hidden rounded-xl mb-3">
        <img
          src={produit.image_url}
          alt={produit.nom}
          className={`w-full h-auto transition-all duration-500 ease-out ${
            loaded ? "opacity-100" : "opacity-70 blur-sm"
          }`}
          loading="lazy"
        />
      </div>
      <h2 className="text-lg font-semibold text-gray-900">{produit.nom}</h2>
      <p className="text-gray-700 text-sm mt-1 whitespace-pre-wrap break-words">{produit.description}</p>
      <div className="flex justify-between items-center mt-3">
        <p className="text-blue-600 font-bold">
          {produit.prix} {produit.devise === "USD" ? "$" : "FC"}
        </p>
        <p className="text-sm font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
          {produit.categorie}
        </p>
      </div>
      <div className="mt-2 text-xs text-gray-600">
        <span className="block font-medium">🏪 boutique {produit.boutique_nom}</span>
        {produit.adresse && <span className="block">📍 {produit.adresse}</span>}
      </div>
    </div>
  );
}
