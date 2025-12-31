import "./globals.css";
import HeadManager from "@/components/HeadManager";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister"


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>
        <HeadManager />
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
