import { WSClientProvider } from "@/context/WSClientProvider";
import type { ReactNode } from "react";

type LayoutProps = {
  children: ReactNode;
  params: Promise<{ slug: string }>;
};

export default async function Layout({ children, params }: LayoutProps) {
  const { slug } = await params;

  return (
    <WSClientProvider slug={slug}>
      {children}
    </WSClientProvider>
  );
}
