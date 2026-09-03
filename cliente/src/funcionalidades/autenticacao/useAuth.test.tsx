import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuth } from "./useAuth";

const mocks = vi.hoisted(() => ({
  authData: {
    id: 1,
    openId: "aluno-teste",
    name: "Aluno Teste",
    email: "aluno@fatec.sp.gov.br",
    loginMethod: "local",
    role: "aluno",
    bio: null,
    avatarUrl: null,
    institution: null,
    course: null,
    semester: null,
    birthDate: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    lastSignedIn: "2026-01-01T00:00:00.000Z",
  },
  invalidate: vi.fn(),
  mutateAsync: vi.fn(),
  refetch: vi.fn(),
  setData: vi.fn(),
}));

vi.mock("@cliente/const", () => ({
  getLoginUrl: () => "/login",
}));

vi.mock("@cliente/biblioteca/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: {
        me: {
          invalidate: mocks.invalidate,
          setData: mocks.setData,
        },
      },
    }),
    auth: {
      me: {
        useQuery: () => ({
          data: mocks.authData,
          error: null,
          isLoading: false,
          refetch: mocks.refetch,
        }),
      },
      logout: {
        useMutation: () => ({
          error: null,
          isPending: false,
          mutateAsync: mocks.mutateAsync,
        }),
      },
    },
  },
}));

describe("useAuth", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("não persiste dados pessoais do usuário no localStorage", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    renderHook(() => useAuth());

    expect(setItemSpy).not.toHaveBeenCalledWith(
      "manus-runtime-user-info",
      expect.any(String)
    );
    expect(localStorage.getItem("manus-runtime-user-info")).toBeNull();
  });
});
