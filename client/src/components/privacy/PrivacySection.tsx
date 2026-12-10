import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDbDateTime, saveFile } from "@/lib/download";

/**
 * Direitos do titular (LGPD, art. 18) ao alcance de um clique: baixar os
 * próprios dados (acesso e portabilidade) e excluir a conta (eliminação).
 */
export function PrivacySection({
  acceptedVersion,
  acceptedAt,
}: {
  acceptedVersion: string | null;
  acceptedAt: string | null;
}) {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const exportData = trpc.privacy.exportMyData.useMutation({
    onSuccess: data => {
      saveFile(
        JSON.stringify(data, null, 2),
        `meus-dados-nexus-${new Date().toISOString().slice(0, 10)}.json`,
        "application/json"
      );
      toast.success("Arquivo com seus dados baixado.");
    },
    onError: err => toast.error(err.message),
  });

  const deleteAccount = trpc.privacy.deleteAccount.useMutation({
    onSuccess: async () => {
      setOpen(false);
      utils.auth.me.setData(undefined, null);
      await utils.invalidate();
      toast.success("Conta excluída. Seus dados pessoais foram removidos.");
      navigate("/");
    },
    onError: err => toast.error(err.message),
  });

  const canDelete = password.length > 0 && confirm === "EXCLUIR";

  return (
    <section
      aria-labelledby="privacidade-titulo"
      className="bg-white rounded-2xl border border-border p-6"
    >
      <h3
        id="privacidade-titulo"
        className="font-bold text-foreground text-base flex items-center gap-2 mb-2"
      >
        <ShieldCheck className="w-4 h-4 text-brand-700" aria-hidden="true" />
        Privacidade e seus dados
      </h3>
      <p className="text-sm text-muted-foreground mb-4">
        {acceptedVersion
          ? `Você declarou ciência da política (versão ${acceptedVersion}) em ${formatDbDateTime(acceptedAt)}.`
          : "Você ainda não declarou ciência da política de privacidade."}{" "}
        <Link
          href="/privacidade"
          className="text-brand-700 underline underline-offset-2"
        >
          Ler a política
        </Link>
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="outline"
          className="rounded-xl"
          disabled={exportData.isPending}
          onClick={() => exportData.mutate()}
        >
          <Download className="w-4 h-4 mr-1.5" aria-hidden="true" />
          {exportData.isPending ? "Preparando…" : "Baixar meus dados (JSON)"}
        </Button>
        <Button
          variant="outline"
          className="rounded-xl border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
          onClick={() => {
            setPassword("");
            setConfirm("");
            setOpen(true);
          }}
        >
          <Trash2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Excluir minha conta
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir minha conta</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  Seu nome, e-mail, perfil, competências, pedidos, propostas em
                  rascunho e notificações serão apagados, e você sairá de todos
                  os projetos. Comprovantes emitidos serão revogados.
                </p>
                <p>
                  Horas já aprovadas permanecem nos projetos como &ldquo;Usuário
                  removido&rdquo;, para a prestação de contas. Não há como
                  desfazer. Se precisar de um comprovante, baixe-o antes.
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={e => {
              e.preventDefault();
              if (!canDelete) return;
              deleteAccount.mutate({ password, confirm: "EXCLUIR" });
            }}
          >
            <div>
              <Label htmlFor="excluir-senha" className="text-xs font-bold">
                Sua senha
              </Label>
              <Input
                id="excluir-senha"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="excluir-confirma" className="text-xs font-bold">
                Digite EXCLUIR para confirmar
              </Label>
              <Input
                id="excluir-confirma"
                value={confirm}
                autoComplete="off"
                onChange={e => setConfirm(e.target.value.toUpperCase())}
                className="mt-1 rounded-xl"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={!canDelete || deleteAccount.isPending}
                className="rounded-xl bg-red-700 text-white hover:bg-red-800"
              >
                {deleteAccount.isPending
                  ? "Excluindo…"
                  : "Excluir definitivamente"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
