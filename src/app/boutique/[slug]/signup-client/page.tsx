// cnk/src/app/boutique/[slug]/signup-client/page.tsx
"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function SignupClient() {
  const router = useRouter();
  const { slug } = useParams() as { slug: string };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nom, setNom] = useState("");
  const [lieu, setLieu] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [strength, setStrength] = useState(0);

  const validateEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const validatePassword = (pwd: string) => {
    return (
      pwd.length >= 8 &&
      /[A-Z]/.test(pwd) &&
      /[a-z]/.test(pwd) &&
      /[0-9]/.test(pwd) &&
      /[^A-Za-z0-9]/.test(pwd)
    );
  };

  const calculateStrength = (pwd: string) => {
    let score = 0;

    if (pwd.length >= 8) score += 20;
    if (/[a-z]/.test(pwd)) score += 20;
    if (/[A-Z]/.test(pwd)) score += 20;
    if (/[0-9]/.test(pwd)) score += 20;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 20;

    setStrength(score);
  };

  const signup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!nom || !lieu || !email || !password) {
      setError("Tous les champs sont requis.");
      return;
    }

    if (!validateEmail(email)) {
      setError("Email invalide.");
      return;
    }

    if (!validatePassword(password)) {
      setError(
        "Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un symbole."
      );
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(`/api/proxy/api/clients/auth/signup`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, slug, nom, lieu }),
      });

      const data = await res.json();

      if (res.ok) {
        router.replace(`/boutique/${slug}`);
      } else {
        setError(data.detail || "Erreur d'inscription.");
      }
    } catch {
      setError("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  };

  const strengthColor = () => {
    if (strength <= 40) return "bg-red-500";
    if (strength <= 80) return "bg-yellow-500";
    return "bg-green-600";
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 px-4 relative">

      {/* Retour */}
      <button
        onClick={() => router.push(`/boutique/${slug}`)}
        className="absolute top-6 left-6 flex items-center text-gray-700 dark:text-gray-300 hover:text-indigo-600 transition"
      >
        <ArrowLeft className="w-5 h-5 mr-1" />
        <span>Boutique</span>
      </button>

      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-xl shadow-lg p-8">
        <h2 className="text-2xl font-bold mb-4 text-center text-gray-800 dark:text-white">
          Inscription client
        </h2>

        <form onSubmit={signup} className="space-y-4">

          {error && <p className="text-red-500 text-center text-sm">{error}</p>}

          <input
            placeholder="Nom complet"
            value={nom}
            onChange={(e) => {
              setNom(e.target.value);
              setError("");
            }}
            className="w-full px-4 py-2 rounded border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500"
          />

          <input
            placeholder="Lieu (ville / quartier)"
            value={lieu}
            onChange={(e) => {
              setLieu(e.target.value);
              setError("");
            }}
            className="w-full px-4 py-2 rounded border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500"
          />

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            className="w-full px-4 py-2 rounded border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500"
          />

          <div>
            <input
              type="password"
              placeholder="Mot de passe"
              value={password}
              onChange={(e) => {
                const val = e.target.value;
                setPassword(val);
                calculateStrength(val);
                setError("");
              }}
              className="w-full px-4 py-2 rounded border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500"
            />

            {password && (
              <div className="w-full h-2 bg-gray-300 dark:bg-gray-700 rounded mt-2">
                <div
                  className={`h-full rounded transition-all duration-300 ${strengthColor()}`}
                  style={{ width: `${strength}%` }}
                ></div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg transition ${
              loading ? "opacity-60 cursor-not-allowed" : ""
            }`}
          >
            {loading ? "Patiente..." : "S’inscrire"}
          </button>

          <p className="text-sm text-gray-600 dark:text-gray-400 text-center mt-4">
            Déjà inscrit ?{" "}
            <Link
              href={`/boutique/${slug}/login-client`}
              className="text-indigo-600 hover:underline"
            >
              Connecte-toi
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
