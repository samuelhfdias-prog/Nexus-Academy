import {
  addUserSkill,
  createSkill,
  deleteSkill,
  getAllSkills,
  getUserSkills,
  removeUserSkill,
} from "../../repositorios";

type NivelCompetencia = "basico" | "intermediario" | "avancado";

export async function listarCompetencias() {
  return getAllSkills();
}

export async function criarCompetencia(input: {
  name: string;
  category?: string | undefined;
}) {
  await createSkill(input);
  return { success: true };
}

export async function excluirCompetencia(skillId: number) {
  await deleteSkill(skillId);
  return { success: true };
}

export async function listarCompetenciasDoUsuario(userId: number) {
  return getUserSkills(userId);
}

export async function adicionarCompetenciaAoPerfil(input: {
  userId: number;
  skillId: number;
  level: NivelCompetencia;
}) {
  await addUserSkill(input);
  return { success: true };
}

export async function removerCompetenciaDoPerfil(
  userId: number,
  skillId: number
) {
  await removeUserSkill(userId, skillId);
  return { success: true };
}
