import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "@servidor/rotas";

export const trpc = createTRPCReact<AppRouter>();
