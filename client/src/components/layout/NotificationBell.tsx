import { useState } from "react";
import { useLocation } from "wouter";
import { Bell, CheckCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { timeAgo, parseDbDate } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NotificationBellProps {
  /** Ícone branco sobre o hero transparente da home. */
  inverted?: boolean;
}

/**
 * Sino de notificações.
 * - O contador vem do servidor (não depende de baixar a lista inteira).
 * - A lista só é carregada ao abrir o menu (10 mais recentes).
 * - Clicar marca AQUELA notificação como lida e abre o link relacionado.
 *   Antes, abrir o menu marcava todas como lidas, mesmo sem lê-las.
 */
export function NotificationBell({ inverted = false }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const { data: unread = 0 } = trpc.notifications.unreadCount.useQuery(
    undefined,
    {
      refetchInterval: 60_000,
      refetchOnWindowFocus: true,
    }
  );
  const { data, isLoading } = trpc.notifications.list.useQuery(
    { limit: 10 },
    { enabled: open }
  );

  const refresh = () => {
    utils.notifications.unreadCount.invalidate();
    utils.notifications.list.invalidate();
  };
  const markOne = trpc.notifications.markAsRead.useMutation({
    onSuccess: refresh,
  });
  const markAll = trpc.notifications.markAllAsRead.useMutation({
    onSuccess: refresh,
  });

  const label =
    unread > 0
      ? `Notificações: ${unread} não ${unread === 1 ? "lida" : "lidas"}`
      : "Notificações";

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={label}
          title={label}
          className={`relative p-2 rounded-full transition-colors ${
            inverted
              ? "text-white hover:bg-white/10"
              : "text-[#1F2937] hover:bg-[#F3F9F6]"
          }`}
        >
          <Bell className="w-5 h-5" aria-hidden="true" />
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-[18px] text-center border-2 border-white"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 mt-1 max-h-[420px] overflow-y-auto p-0"
      >
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between sticky top-0 bg-white z-10">
          <p className="font-bold text-[#1F2937]">Notificações</p>
          {unread > 0 && (
            <button
              onClick={e => {
                e.preventDefault();
                markAll.mutate();
              }}
              className="text-xs font-semibold text-[#1E9A78] hover:underline flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Marcar todas como lidas
            </button>
          )}
        </div>

        {isLoading ? (
          <p className="px-4 py-8 text-center text-sm text-[#6B7280]">
            Carregando…
          </p>
        ) : data && data.items.length > 0 ? (
          data.items.map(n => (
            <DropdownMenuItem
              key={n.id}
              onSelect={() => {
                if (!n.read) markOne.mutate({ id: n.id });
                if (n.link) navigate(n.link);
              }}
              className={`flex flex-col items-start gap-1 px-4 py-3 rounded-none border-b border-[#E5E7EB] last:border-0 cursor-pointer ${
                n.read ? "" : "bg-[#F3F9F6]"
              }`}
            >
              <span className="flex items-center gap-2 w-full">
                {!n.read && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#24B68E] flex-shrink-0"
                    aria-label="Não lida"
                  />
                )}
                <span className="text-sm font-bold text-[#1F2937]">
                  {n.title}
                </span>
              </span>
              <span className="text-xs text-[#4B5563] leading-relaxed">
                {n.message}
              </span>
              <time
                className="text-[11px] text-[#6B7280]"
                dateTime={parseDbDate(n.createdAt)?.toISOString()}
                title={parseDbDate(n.createdAt)?.toLocaleString("pt-BR")}
              >
                {timeAgo(n.createdAt)}
              </time>
            </DropdownMenuItem>
          ))
        ) : (
          <div className="px-4 py-8 text-center">
            <Bell
              className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2 opacity-30"
              aria-hidden="true"
            />
            <p className="text-sm text-[#6B7280]">Nenhuma notificação</p>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
