import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import { Label } from "@cliente/componentes/ui/label";
import { trpc } from "@cliente/biblioteca/trpc";
import { CheckCircle2, KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";

export default function RedefinirSenha() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get("token") ?? "");
  }, []);

  const mutation = trpc.phase4.resetPassword.useMutation({
    onSuccess: () => {
      setDone(true);
      toast.success("Senha redefinida com sucesso.");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <AppLayout>
      <main className="min-h-screen bg-[#F9FAFB] pt-28 pb-16">
        <div className="container max-w-lg">
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F9F6] text-[#24B68E]">
              {done ? <CheckCircle2 className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
            </div>
            <h1 className="text-2xl font-800 text-[#1F2937]">
              Nova senha
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Defina uma senha forte para voltar a acessar sua conta no Nexus.
            </p>

            {done ? (
              <div className="mt-6 space-y-4">
                <p className="rounded-xl border border-[#24B68E]/20 bg-[#F3F9F6] p-4 text-sm font-700 text-[#1F2937]">
                  Sua senha foi atualizada. Você já pode iniciar sessão.
                </p>
                <Link href="/login">
                  <Button className="w-full rounded-xl bg-[#24B68E] font-800 text-white hover:bg-[#1E9A78]">
                    Ir para o login
                  </Button>
                </Link>
              </div>
            ) : (
              <form
                className="mt-6 space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutation.mutate({ token, password });
                }}
              >
                <div>
                  <Label htmlFor="token">Token de recuperação</Label>
                  <Input
                    id="token"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="password">Nova senha</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Use letras, números e símbolo"
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={mutation.isPending}
                  className="w-full rounded-xl bg-[#24B68E] font-800 text-white hover:bg-[#1E9A78]"
                >
                  {mutation.isPending ? "Atualizando..." : "Redefinir senha"}
                </Button>
              </form>
            )}
          </section>
        </div>
      </main>
    </AppLayout>
  );
}
