// cnk/src/app/boutique/[slug]/login-client/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function LoginClient() {
  const router = useRouter();
  const { slug } = useParams() as { slug: string };

  // Form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Anti-Bruteforce
  const MAX_ATTEMPTS = 5;         // 🔥 bloque après 5 essais
  const COOLDOWN_SECONDS = 30;    // 🔥 temps de blocage

  const [attempts, setAttempts] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  // Charger les données persistées
  useEffect(() => {
    const savedAttempts = Number(localStorage.getItem("client_login_attempts") || 0);
    const savedCooldown = Number(localStorage.getItem("client_login_cooldown") || 0);

    setAttempts(savedAttempts);
    setCooldown(savedCooldown);
  }, []);

  // Timer de cooldown
  useEffect(() => {
    if (cooldown <= 0) return;

    const interval = setInterval(() => {
      setCooldown((prev) => {
        const next = prev - 1;

        if (next <= 0) {
          localStorage.setItem("client_login_cooldown", "0");
        } else {
          localStorage.setItem("client_login_cooldown", next.toString());
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [cooldown]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // 🔒 si bloqué
    if (cooldown > 0) {
      setError(`Trop de tentatives. Réessaie dans ${cooldown}s.`);
      return;
    }

    try {
      const res = await fetch(`/api/proxy/api/clients/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, slug }),
      });

      const data = await res.json();

      if (res.ok) {
        localStorage.removeItem("client_login_attempts");
        localStorage.removeItem("client_login_cooldown");
        router.replace(`/boutique/${slug}`);
      } else {
        setError(data.detail || "Échec de connexion");

        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        localStorage.setItem("client_login_attempts", newAttempts.toString());

        // 🔥 Active blocage
        if (newAttempts >= MAX_ATTEMPTS) {
          setCooldown(COOLDOWN_SECONDS);
          localStorage.setItem("client_login_cooldown", COOLDOWN_SECONDS.toString());
          setAttempts(0);
          localStorage.setItem("client_login_attempts", "0");
        }
      }
    } catch {
      setError("Erreur réseau");
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 px-4 relative">

      <button
        onClick={() => router.push(`/boutique/${slug}`)}
        className="absolute top-6 left-6 flex items-center text-gray-700 dark:text-gray-300 hover:text-indigo-600 transition"
      >
        <ArrowLeft className="w-5 h-5 mr-1" />
        <span>Boutique</span>
      </button>

      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold mb-4 text-center text-gray-800 dark:text-white">
          Connexion client
        </h2>

        {cooldown > 0 && (
          <p className="text-yellow-500 text-center text-sm mb-3">
            Trop de tentatives. Réessaie dans {cooldown}s.
          </p>
        )}

        {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}

        <form onSubmit={login}>
          <input
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={cooldown > 0}
            className="w-full px-4 py-2 mb-4 rounded border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />

          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={cooldown > 0}
            className="w-full px-4 py-2 mb-4 rounded border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />

          <button
            type="submit"
            disabled={cooldown > 0}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Se connecter
          </button>
        </form>

        <p className="text-sm text-gray-600 dark:text-gray-400 text-center mt-4">
          Pas encore de compte ?{" "}
          <Link
            href={`/boutique/${slug}/signup-client`}
            className="text-indigo-600 hover:underline"
          >
            Inscris-toi
          </Link>
        </p>
      </div>
    </div>
  );
}
