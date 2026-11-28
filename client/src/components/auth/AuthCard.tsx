import type { ReactNode } from "react";
import { Link } from "wouter";
import { Logo } from "@/components/Logo";

/** Moldura compartilhada pelas telas de autenticação (logo + cartão central). */
export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <main
      id="conteudo"
      className="min-h-screen bg-gradient-to-br from-secondary to-brand-100 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <span className="w-12 h-12 rounded-2xl bg-brand-700 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
              <Logo className="w-6 h-6 text-white" />
            </span>
            <span className="font-black text-2xl text-foreground">
              Nexus<span className="text-muted-foreground">_</span>
              <span className="text-brand-700">Academic</span>
            </span>
          </Link>
        </div>
        <div className="bg-white rounded-2xl shadow-xl border border-border p-8">
          <h1 className="text-2xl font-extrabold text-foreground">{title}</h1>
          {subtitle && (
            <p className="text-muted-foreground text-sm mt-1 mb-6">
              {subtitle}
            </p>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}
