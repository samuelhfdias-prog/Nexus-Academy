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
    <main className="min-h-screen bg-gradient-to-br from-[#F3F9F6] to-[#E8F5F0] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <span className="w-12 h-12 rounded-2xl bg-[#24B68E] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
              <Logo className="w-6 h-6 text-white" />
            </span>
            <span className="font-black text-2xl text-[#1F2937]">
              Nexus<span className="text-[#6B7280]">_</span>
              <span className="text-[#1E9A78]">Academic</span>
            </span>
          </Link>
        </div>
        <div className="bg-white rounded-2xl shadow-xl border border-[#E5E7EB] p-8">
          <h1 className="text-2xl font-extrabold text-[#1F2937]">{title}</h1>
          {subtitle && (
            <p className="text-[#4B5563] text-sm mt-1 mb-6">{subtitle}</p>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}
