import "./globals.css";
import HeadManager from "@/components/HeadManager";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { WSClientProvider } from "@/context/WSClientProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const slug = "cnk"; // Déclaré à l'intérieur de la fonction
  
  return (
    <html lang="fr">
      <body>
        <HeadManager />
        <WSClientProvider slug={slug}>
          {children}
        </WSClientProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}