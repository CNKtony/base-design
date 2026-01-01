// src/app/mes-commandes/[slug]/page.tsx
"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useWSClient } from "@/context/WSClientProvider";

type Cmd = {
  id: number;
  produit: string;
  quantite: number;
  montant: number;
  devise: string;
  statut: string;
  date: string;
};

export default function ClientMesCommandes() {
  const { slug } = useParams() as { slug: string };
  const [cmds, setCmds] = useState<Cmd[]>([]);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const { addMessageListener  } = useWSClient();
  const router = useRouter();


  useEffect(() => {
    // Écouter les mises à jour de commandes via WebSocket
    const unsubscribe = addMessageListener((evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === "commande_update") {
          setCmds((prev) =>
            prev.map((c) => (c.id === msg.data.id ? msg.data : c))
          );
        }
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    });

    return unsubscribe;
  }, [addMessageListener]);

  useEffect(() => {
    if (!slug) return;


    (async () => {
      // ✅ Vérif session client
      const me = await fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, {
        credentials: "include",
      });
      if (!me.ok) return router.push(`/boutique/${slug}/login-client`);

      // ✅ Charger commandes client
      const commandesRes = await fetch(`/api/proxy/api/commandes/${slug}/me`, {
        credentials: "include",
      });
      if (!commandesRes.ok) return router.push("/");
      const data: Cmd[] = await commandesRes.json();
      setCmds(data);

    })();

    return () => {
};

  }, [slug, router]);

  const annuler = async (id: number) => {
    await fetch(`/api/proxy/api/commandes/${slug}/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    // pas besoin de setCmds ici, le WS mettra à jour automatiquement
    setConfirmingId(null);
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <header className="mb-8 flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-800 dark:text-white">
          Mes commandes
        </h1>
        <Button
          variant="outline"
          onClick={() => router.push(`/boutique/${slug}`)}
        >
          Retour à la boutique
        </Button>
      </header>

      {cmds.length === 0 ? (
        <p className="text-gray-600 dark:text-gray-400">
          Vous n&apos;avez passé aucune commande pour l&apos;instant.
        </p>
      ) : (
        <div className="space-y-4">
          {cmds.map((c) => (
            <div
              key={c.id}
              className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-white dark:bg-gray-900 shadow-sm hover:shadow-md transition"
            >
              <div className="flex justify-between items-center mb-2">
                <h2 className="font-semibold text-lg text-gray-900 dark:text-white">
                  {c.produit}
                </h2>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {new Date(c.date).toLocaleString()}
                </span>
              </div>

              <p className="text-sm text-gray-700 dark:text-gray-300">
                Quantité : <strong>{c.quantite}</strong>
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Montant :{" "}
                <strong>
                  {c.montant % 1 === 0
                    ? c.montant
                    : c.montant.toFixed(2)}{" "}
                  {c.devise === "USD" ? "$" : "FC"}
                </strong>
              </p>
              <p
                className={`text-sm mt-1 font-medium ${
                  c.statut === "En attente"
                    ? "text-orange-600 dark:text-orange-400"
                    : c.statut === "Annulée"
                    ? "text-red-600 dark:text-red-400"
                    : "text-green-700 dark:text-green-400"
                }`}
              >
                Statut : <em>{c.statut}</em>
              </p>

              {c.statut === "En attente" && (
                <>
                  {confirmingId === c.id ? (
                    <div className="flex gap-2 mt-4">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => annuler(c.id)}
                      >
                        Confirmer l’annulation
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmingId(null)}
                      >
                        Annuler
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmingId(c.id)}
                      className="mt-3"
                    >
                      Annuler la commande
                    </Button>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
