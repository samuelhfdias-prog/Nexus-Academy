import { TRPCError } from "@trpc/server";
import type {
  CallApplicationStatus,
  CallCategory,
  CallStatus,
  CreateCallInput,
  ListCallsQuery,
  UpdateCallInput,
} from "../../../compartilhado/esquemas/chamadas";
import type { Call, InsertCall, InsertCallApplication } from "../../../drizzle/schema";
import {
  countCallApplications,
  createAuditLog,
  createCall,
  createCallApplication,
  createNotification,
  deleteCall,
  getCallApplicationById,
  getCallApplications,
  getCallById,
  getCalls,
  getUserCallApplications,
  hasExistingCallApplication,
  updateCall,
  updateCallApplication,
  withTransaction,
} from "../../repositorios";

type UsuarioChamada = {
  id: number;
  role: "aluno" | "professor" | "admin";
  name?: string | null;
  email?: string | null;
};

function exigirChamadaEncontrada<T>(chamada: T | null | undefined): T {
  if (!chamada) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Chamada não encontrada",
    });
  }

  return chamada;
}

function podeGerenciarChamada(usuario: UsuarioChamada, chamada: Call) {
  return usuario.role === "admin" || chamada.createdBy === usuario.id;
}

function exigirGestaoChamada(usuario: UsuarioChamada, chamada: Call) {
  if (!podeGerenciarChamada(usuario, chamada)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não tem permissão para gerenciar esta chamada.",
    });
  }
}

function limparTextoOpcional(valor: string | null | undefined) {
  const texto = valor?.trim();
  return texto ? texto : null;
}

function normalizarData(valor: string) {
  return new Date(valor).toISOString();
}

function exigirPeriodoValido(startsAt: string, endsAt: string) {
  if (Number.isNaN(new Date(startsAt).getTime())) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Data de início inválida.",
    });
  }

  if (Number.isNaN(new Date(endsAt).getTime())) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Data final inválida.",
    });
  }

  if (new Date(startsAt) > new Date(endsAt)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "A data final deve ser posterior ao início da chamada.",
    });
  }
}

function chamadaAbertaParaInscricao(chamada: Call) {
  const agora = new Date();

  return (
    chamada.status === "publicado" &&
    new Date(chamada.startsAt) <= agora &&
    new Date(chamada.endsAt) >= agora
  );
}

function montarDadosChamada(
  input: CreateCallInput,
  usuario: UsuarioChamada
): InsertCall {
  const startsAt = normalizarData(input.startsAt);
  const endsAt = normalizarData(input.endsAt);
  exigirPeriodoValido(startsAt, endsAt);

  return {
    title: input.title,
    summary: input.summary,
    description: input.description,
    category: input.category,
    status: input.status ?? "publicado",
    thematicArea: input.thematicArea ?? null,
    startsAt,
    endsAt,
    submissionUrl: limparTextoOpcional(input.submissionUrl),
    contactEmail: limparTextoOpcional(input.contactEmail),
    maxSlots: input.maxSlots ?? null,
    createdBy: usuario.id,
  };
}

export async function listarChamadasPublicas(input: ListCallsQuery) {
  return getCalls({
    category: input.category,
    thematicArea: input.thematicArea,
    search: input.search,
    page: input.page,
    limit: input.limit,
    publicOnly: true,
  });
}

export async function listarChamadasGerenciaveis(
  input: ListCallsQuery,
  usuario: UsuarioChamada
) {
  const filters: Parameters<typeof getCalls>[0] = {
    category: input.category,
    status: input.status,
    thematicArea: input.thematicArea,
    search: input.search,
    page: input.page,
    limit: input.limit,
  };

  if (usuario.role !== "admin") {
    filters.createdBy = usuario.id;
  }

  return getCalls(filters);
}

export async function obterChamada(
  callId: number,
  usuario?: UsuarioChamada | null
) {
  const chamada = exigirChamadaEncontrada(await getCallById(callId));

  if (
    chamada.call.status !== "publicado" &&
    (!usuario || !podeGerenciarChamada(usuario, chamada.call))
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Esta chamada ainda não está pública.",
    });
  }

  return chamada;
}

export async function criarChamada(
  input: CreateCallInput,
  usuario: UsuarioChamada
) {
  const callId = await withTransaction(async tx => {
    const createdCallId = await createCall(montarDadosChamada(input, usuario), tx);
    await createAuditLog(
      {
        entity: "call",
        entityId: createdCallId,
        action: "chamada.criada",
        actorId: usuario.id,
        payload: JSON.stringify({
          category: input.category,
          status: input.status ?? "publicado",
        }),
      },
      tx
    );
    return createdCallId;
  });

  return { success: true, callId };
}

export async function atualizarChamada(
  input: UpdateCallInput,
  usuario: UsuarioChamada
) {
  const chamada = exigirChamadaEncontrada(await getCallById(input.id));
  exigirGestaoChamada(usuario, chamada.call);

  const startsAt = input.startsAt
    ? normalizarData(input.startsAt)
    : chamada.call.startsAt;
  const endsAt = input.endsAt ? normalizarData(input.endsAt) : chamada.call.endsAt;
  exigirPeriodoValido(startsAt, endsAt);

  const dados: Parameters<typeof updateCall>[1] = {
    startsAt,
    endsAt,
  };

  if (input.title !== undefined) dados.title = input.title;
  if (input.summary !== undefined) dados.summary = input.summary;
  if (input.description !== undefined) dados.description = input.description;
  if (input.category !== undefined) dados.category = input.category as CallCategory;
  if (input.status !== undefined) dados.status = input.status as CallStatus;
  if (input.thematicArea !== undefined) dados.thematicArea = input.thematicArea;
  if (input.submissionUrl !== undefined) {
    dados.submissionUrl = limparTextoOpcional(input.submissionUrl);
  }
  if (input.contactEmail !== undefined) {
    dados.contactEmail = limparTextoOpcional(input.contactEmail);
  }
  if (input.maxSlots !== undefined) dados.maxSlots = input.maxSlots;

  await withTransaction(async tx => {
    await updateCall(input.id, dados, tx);
    await createAuditLog(
      {
        entity: "call",
        entityId: input.id,
        action: "chamada.atualizada",
        actorId: usuario.id,
      },
      tx
    );
  });

  return { success: true };
}

export async function excluirChamada(callId: number, usuario: UsuarioChamada) {
  const chamada = exigirChamadaEncontrada(await getCallById(callId));
  exigirGestaoChamada(usuario, chamada.call);

  await withTransaction(async tx => {
    await deleteCall(callId, tx);
    await createAuditLog(
      {
        entity: "call",
        entityId: callId,
        action: "chamada.excluida",
        actorId: usuario.id,
      },
      tx
    );
  });

  return { success: true };
}

export async function inscreverAlunoNaChamada(
  input: { callId: number; message?: string | undefined },
  usuario: UsuarioChamada
) {
  if (usuario.role !== "aluno") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas alunos podem manifestar interesse em chamadas.",
    });
  }

  const chamada = exigirChamadaEncontrada(await getCallById(input.callId));
  if (!chamadaAbertaParaInscricao(chamada.call)) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Esta chamada não está recebendo inscrições no momento.",
    });
  }

  const hasApplication = await hasExistingCallApplication(input.callId, usuario.id);
  if (hasApplication) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Você já demonstrou interesse nesta chamada.",
    });
  }

  const applicationId = await withTransaction(async tx => {
    const dados: InsertCallApplication = {
      callId: input.callId,
      userId: usuario.id,
      message: limparTextoOpcional(input.message),
      status: "enviada",
    };
    const createdApplicationId = await createCallApplication(dados, tx);

    await createNotification(
      {
        userId: chamada.call.createdBy,
        title: "Novo interesse em chamada",
        message: `${usuario.name ?? "Um aluno"} demonstrou interesse em "${chamada.call.title}".`,
      },
      tx
    );

    await createAuditLog(
      {
        entity: "call_application",
        entityId: createdApplicationId,
        action: "chamada.interesse_enviado",
        actorId: usuario.id,
        payload: JSON.stringify({ callId: input.callId }),
      },
      tx
    );

    return createdApplicationId;
  });

  return { success: true, applicationId };
}

export async function listarMinhasInscricoesChamada(userId: number) {
  return getUserCallApplications(userId);
}

export async function listarInscricoesDaChamada(
  callId: number,
  usuario: UsuarioChamada
) {
  const chamada = exigirChamadaEncontrada(await getCallById(callId));
  exigirGestaoChamada(usuario, chamada.call);

  return getCallApplications(callId);
}

async function exigirVagaParaAprovacao(
  chamada: Call,
  executor: Parameters<typeof countCallApplications>[2]
) {
  if (!chamada.maxSlots) return;

  const aprovadas = await countCallApplications(
    chamada.id,
    ["aprovada"],
    executor
  );

  if (aprovadas >= chamada.maxSlots) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Esta chamada já atingiu o limite de vagas aprovadas.",
    });
  }
}

export async function revisarInscricaoChamada(
  input: {
    applicationId: number;
    approved: boolean;
    note?: string | undefined;
  },
  usuario: UsuarioChamada
) {
  const inscricao = exigirChamadaEncontrada(
    await getCallApplicationById(input.applicationId)
  );
  exigirGestaoChamada(usuario, inscricao.call);

  const novoStatus: CallApplicationStatus = input.approved
    ? "aprovada"
    : "rejeitada";

  await withTransaction(async tx => {
    if (novoStatus === "aprovada") {
      await exigirVagaParaAprovacao(inscricao.call, tx);
    }

    await updateCallApplication(
      input.applicationId,
      {
        status: novoStatus,
        reviewNote: limparTextoOpcional(input.note),
        reviewedBy: usuario.id,
        reviewedAt: new Date().toISOString(),
      },
      tx
    );

    await createNotification(
      {
        userId: inscricao.application.userId,
        title: input.approved ? "Inscrição aprovada" : "Inscrição não aprovada",
        message:
          `Sua manifestação de interesse em "${inscricao.call.title}" foi ` +
          (input.approved ? "aprovada." : "não aprovada.") +
          (input.note ? ` Observação: ${input.note}` : ""),
      },
      tx
    );

    await createAuditLog(
      {
        entity: "call_application",
        entityId: input.applicationId,
        action: input.approved
          ? "chamada.inscricao_aprovada"
          : "chamada.inscricao_rejeitada",
        actorId: usuario.id,
        payload: JSON.stringify({
          callId: inscricao.call.id,
          note: input.note ?? null,
        }),
      },
      tx
    );
  });

  return { success: true };
}
