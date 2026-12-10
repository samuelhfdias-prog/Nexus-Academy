import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { PrivacyNotice } from "@/components/privacy/PrivacyNotice";

interface AppLayoutProps {
  children: ReactNode;
  transparentNav?: boolean;
  hideFooter?: boolean;
}

export function AppLayout({
  children,
  transparentNav = false,
  hideFooter = false,
}: AppLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Primeiro item focável: permite pular a navegação (WCAG 2.4.1) */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-brand-700 focus:text-white focus:font-bold focus:shadow-lg"
      >
        Pular para o conteúdo
      </a>
      <Navbar transparent={transparentNav} />
      <main
        id="conteudo"
        tabIndex={-1}
        className={`flex-1 flex flex-col outline-none ${transparentNav ? "" : "pt-[72px] lg:pt-[88px]"}`}
      >
        {/* Com navbar transparente (Home) o aviso ficaria sob o menu fixo. */}
        {!transparentNav && <PrivacyNotice />}
        {children}
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
}
