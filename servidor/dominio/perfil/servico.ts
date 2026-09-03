import { TRPCError } from "@trpc/server";
import { toPublicUser } from "../../../compartilhado/dto/user";
import {
  getUserById,
  getUserProjects,
  getUserSkills,
  updateUser,
} from "../../repositorios";

export type AtualizarPerfilInput = {
  name?: string | undefined;
  bio?: string | undefined;
  institution?: string | undefined;
  course?: string | undefined;
  semester?: number | undefined;
  birthDate?: string | null | undefined;
};

export async function obterPerfilUsuario(userId: number) {
  const user = await getUserById(userId);
  if (!user) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }

  const [skills, projects] = await Promise.all([
    getUserSkills(userId),
    getUserProjects(userId),
  ]);

  return {
    user: toPublicUser(user),
    skills,
    projects,
  };
}

export async function atualizarPerfilUsuario(
  userId: number,
  input: AtualizarPerfilInput
) {
  await updateUser(userId, input);
  return { success: true };
}
