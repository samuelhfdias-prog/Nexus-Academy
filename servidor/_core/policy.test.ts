import { TRPCError } from "@trpc/server";
import { describe, expect, it } from "vitest";

import {
  assertCanEditProject,
  canEditProject,
  canReadProject,
  canReviewProposal,
  canSubmitStudentProject,
  isAdmin,
  isProfessorOrAdmin,
} from "./policy";

const aluno = { id: 1, role: "aluno" as const };
const professor = { id: 2, role: "professor" as const };
const admin = { id: 3, role: "admin" as const };

const projetoPublicoAprovado = {
  approvalStatus: "aprovado" as const,
  isPublic: true,
  ownerId: professor.id,
  status: "ativo" as const,
};

describe("políticas de autorização", () => {
  it("identifica papéis administrativos sem promover aluno por engano", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(professor)).toBe(false);
    expect(isAdmin(aluno)).toBe(false);

    expect(isProfessorOrAdmin(professor)).toBe(true);
    expect(isProfessorOrAdmin(admin)).toBe(true);
    expect(isProfessorOrAdmin(aluno)).toBe(false);
  });

  it("permite editar projeto apenas para responsável ou admin", () => {
    expect(canEditProject(professor, projetoPublicoAprovado)).toBe(true);
    expect(canEditProject(admin, projetoPublicoAprovado)).toBe(true);
    expect(canEditProject(aluno, projetoPublicoAprovado)).toBe(false);

    expect(() => assertCanEditProject(aluno, projetoPublicoAprovado)).toThrow(
      TRPCError
    );
  });

  it("permite revisão de proposta apenas para professor ou admin", () => {
    expect(canReviewProposal(professor)).toBe(true);
    expect(canReviewProposal(admin)).toBe(true);
    expect(canReviewProposal(aluno)).toBe(false);
  });

  it("permite submissão apenas para o próprio aluno autor da proposta", () => {
    expect(canSubmitStudentProject(aluno, { studentId: aluno.id })).toBe(true);
    expect(canSubmitStudentProject(aluno, { studentId: professor.id })).toBe(
      false
    );
  });

  it("oculta projeto privado, pausado ou pendente de visitante", () => {
    expect(canReadProject(null, projetoPublicoAprovado)).toBe(true);
    expect(
      canReadProject(null, { ...projetoPublicoAprovado, isPublic: false })
    ).toBe(false);
    expect(
      canReadProject(null, { ...projetoPublicoAprovado, status: "em_pausa" })
    ).toBe(false);
    expect(
      canReadProject(null, {
        ...projetoPublicoAprovado,
        approvalStatus: "pendente_aprovacao",
      })
    ).toBe(false);
  });

  it("mantém acesso interno para responsável, admin ou membro do projeto", () => {
    const projetoPrivado = { ...projetoPublicoAprovado, isPublic: false };

    expect(canReadProject(professor, projetoPrivado)).toBe(true);
    expect(canReadProject(admin, projetoPrivado)).toBe(true);
    expect(canReadProject(aluno, projetoPrivado, [aluno.id])).toBe(true);
    expect(canReadProject(aluno, projetoPrivado)).toBe(false);
  });
});
