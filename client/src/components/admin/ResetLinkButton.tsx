import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Gera um link de redefinição de senha para um usuário (válido por 30 min, uso
 * único). Útil quando o envio de e-mail (SMTP) não está configurado.
 * O link dá acesso à conta: entregue somente à própria pessoa, por canal confiável.
 */
export function ResetLinkButton({
  userId,
  userName,
}: {
  userId: number;
  userName: string | null;
}) {
  const [link, setLink] = useState<{ url: string; expiresAt: Date } | null>(
    null
  );
  const create = trpc.admin.createPasswordResetLink.useMutation({
    onSuccess: data =>
      setLink({ url: data.url, expiresAt: new Date(data.expiresAt) }),
    onError: e => toast.error(e.message),
  });

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      toast.success("Link copiado");
    } catch {
      toast.error(
        "Não foi possível copiar. Selecione o texto e copie manualmente."
      );
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => create.mutate({ userId })}
        disabled={create.isPending}
        aria-label={`Gerar link de redefinição de senha para ${userName ?? "usuário"}`}
        title="Gerar link de redefinição de senha"
      >
        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
      </Button>

      <Dialog open={!!link} onOpenChange={o => !o && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link de redefinição de senha</DialogTitle>
            <DialogDescription>
              Entregue este link somente para {userName ?? "o usuário"}, por um
              canal confiável. Ele vale até{" "}
              {link?.expiresAt.toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              e só pode ser usado uma vez. Gerar um novo link invalida este.
            </DialogDescription>
          </DialogHeader>
          <input
            readOnly
            value={link?.url ?? ""}
            onFocus={e => e.currentTarget.select()}
            aria-label="Link de redefinição"
            className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] text-xs font-mono"
          />
          <DialogFooter>
            <Button onClick={copy} className="gap-2">
              <Copy className="w-4 h-4" aria-hidden="true" /> Copiar link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
