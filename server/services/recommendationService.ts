/**
 * Recomendações: projetos para um aluno e alunos para um projeto.
 * A pontuação e os motivos vêm de ./matching (funções puras e testadas).
 */
import type { User } from "../../drizzle/schema";
import {
  candidateStudents,
  getProjectById,
  openProjects,
  skillsOfProjects,
  skillsOfUsers,
  userProjectLinks,
} from "../db";
import { scoreMatch } from "./matching";
import { notFound } from "./errors";

const parseTags = (raw: string | null) => {
  if (!raw) return "";
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.join(" ") : "";
  } catch {
    return "";
  }
};

/** Pontuação mínima para aparecer na lista (abaixo disso é ruído). */
export const MIN_SCORE = 15;

export async function recommendProjectsFor(user: User, limit = 6) {
  const [mySkills, links, open] = await Promise.all([
    skillsOfUsers([user.id]).then(m => m.get(user.id) ?? []),
    userProjectLinks(user.id),
    openProjects(),
  ]);
  const candidates = open.filter(
    p =>
      !links.linked.has(p.id) &&
      p.ownerId !== user.id &&
      (p.maxMembers == null || Number(p.members) < p.maxMembers)
  );
  const projectSkills = await skillsOfProjects(candidates.map(p => p.id));
  const profile = {
    skills: mySkills,
    text: [user.bio, user.course, ...mySkills.map(s => s.name)]
      .filter(Boolean)
      .join(" "),
    areas: links.areas,
  };
  const items = candidates
    .map(p => {
      const m = scoreMatch(profile, {
        skills: projectSkills.get(p.id) ?? [],
        text: [p.title, p.description, parseTags(p.tags), p.thematicArea].join(
          " "
        ),
        area: p.thematicArea,
      });
      return {
        project: {
          id: p.id,
          title: p.title,
          thematicArea: p.thematicArea,
          owner: p.ownerName,
          vacancies:
            p.maxMembers == null ? null : p.maxMembers - Number(p.members),
        },
        ...m,
      };
    })
    .filter(r => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.project.id - b.project.id)
    .slice(0, limit);
  return {
    hasSkills: mySkills.length > 0,
    items,
  };
}

export async function recommendStudentsFor(projectId: number, limit = 8) {
  const project = await getProjectById(projectId);
  if (!project) throw notFound("Projeto não encontrado");
  const p = project.project;
  const [needed, students] = await Promise.all([
    skillsOfProjects([projectId]).then(m => m.get(projectId) ?? []),
    candidateStudents(projectId),
  ]);
  const skillMap = await skillsOfUsers(students.map(s => s.id));
  const target = {
    skills: needed,
    text: [p.title, p.description, parseTags(p.tags), p.thematicArea].join(" "),
    area: p.thematicArea,
  };
  const items = students
    .map(s => {
      const sk = skillMap.get(s.id) ?? [];
      const m = scoreMatch(
        {
          skills: sk,
          text: [s.bio, s.course, ...sk.map(x => x.name)]
            .filter(Boolean)
            .join(" "),
          areas: s.areas,
        },
        target
      );
      const reasons = [...m.reasons];
      if (s.activeProjects >= 3)
        reasons.push(
          `Já participa de ${s.activeProjects} projetos ativos (disponibilidade limitada).`
        );
      if (s.requested) reasons.push("Já pediu para participar deste projeto.");
      // Disponibilidade pesa pouco e só para baixo: 3+ projetos ativos tira 10 pontos.
      const score = Math.max(0, m.score - (s.activeProjects >= 3 ? 10 : 0));
      return {
        student: {
          id: s.id,
          name: s.name ?? "Aluno",
          course: s.course,
          semester: s.semester,
          activeProjects: s.activeProjects,
          requested: s.requested,
        },
        ...m,
        score,
        reasons,
      };
    })
    .filter(r => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.student.id - b.student.id)
    .slice(0, limit);
  return { projectHasSkills: needed.length > 0, items };
}
