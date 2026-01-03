import "./globals.css";
import HeadManager from "@/components/HeadManager";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { WSClientProvider } from "@/context/WSClientProvider";
import type { Metadata } from "next";

const routesMetadata: Record<string, { title: string; description: string }> = {
  "/": {
    title: "nom de la boutique",
    description: "vois les produits et passe des commandes",
  },
  "/contact": {
    title: "Discussion avec la boutique",
    description: "Contacte la boutique pour toute question",
  },
  "/login-client": {
    title: "Connexion client",
    description: "Connecte-toi pour pouvoir intéragir avec la boutique",
  },
  "/mes-commandes": {
    title: "Mes commandes",
    description: "Gère tes commandes",
  },
  "/signup-client": {
    title: "Inscription client",
    description: "Inscris-toi pour pouvoir intéragir avec la boutique",
  },
};
export const metadata: Metadata = {
  title: "nom de la boutique",
  description: "vois les produits et passe des commandes",
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const meta = routesMetadata["/"];
  
  return (
    <html lang="fr">
        <head>
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
      </head>
      <body>
        <HeadManager />
        <WSClientProvider>
          {children}
        </WSClientProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}