/**
 * ─── Testes de Segurança: Módulo de Autenticação Local ───────────────────────
 *
 * Cobre os seguintes requisitos de segurança:
 * 1. Hash bcrypt: senhas NUNCA armazenadas em texto puro
 * 2. Validação de força de senha: critérios OWASP/NIST
 * 3. Tratamento seguro de erros: mensagens genéricas, timing constante
 * 4. Account lockout: bloqueio após tentativas excessivas
 */

import { describe, expect, it, vi, beforeEach } from "vitest";
import bcrypt from "bcrypt";
import {
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
  loginUser,
  registerUser,
  LOGIN_FAILED_MSG,
} from "./auth-local";
import { toSelfUser } from "./_core/userDto";

// ─── Mock do módulo de banco de dados ────────────────────────────────────────
vi.mock("./db", () => ({
  getDb: vi.fn(),
}));

import { getDb } from "./db";

// ─── 1. Testes de Validação de Força de Senha ─────────────────────────────────
describe("validatePasswordStrength (NIST SP 800-63B)", () => {
  describe("Comprimento é o critério principal", () => {
    it("rejeita senha com menos de 12 caracteres", () => {
      const result = validatePasswordStrength("Ab1!xyz");
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toMatch(/12 caracteres/);
    });

    it("rejeita senha acima de 128 caracteres", () => {
      expect(validatePasswordStrength("a b ".repeat(40)).isValid).toBe(false);
    });

    it("aceita frase longa SEM maiúscula, número ou símbolo", () => {
      const result = validatePasswordStrength(
        "cafe com pao de queijo na varanda"
      );
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it("não exige composição: só minúsculas e longa é válida", () => {
      expect(validatePasswordStrength("girassolamarelodojardim").isValid).toBe(
        true
      );
    });
  });

  describe("Senhas comuns e previsíveis", () => {
    it.each([
      "passwordpassword",
      "Password12345678",
      "123456789012",
      "qwertyqwertyqwerty",
      "senha12345678",
      "fatecpompeia2026",
    ])("rejeita %s", pw => {
      expect(validatePasswordStrength(pw).isValid).toBe(false);
    });

    it("é case-insensitive", () => {
      expect(validatePasswordStrength("PASSWORDPASSWORD").isValid).toBe(false);
    });

    it("rejeita um único caractere repetido", () => {
      expect(validatePasswordStrength("aaaaaaaaaaaaaaaa").isValid).toBe(false);
    });

    it("rejeita senha igual ao e-mail ou contendo a parte local dele", () => {
      expect(
        validatePasswordStrength("joao.pereira@fatec.sp.gov.br", {
          email: "joao.pereira@fatec.sp.gov.br",
        }).isValid
      ).toBe(false);
      expect(
        validatePasswordStrength("joao.pereira-minha-senha", {
          email: "joao.pereira@fatec.sp.gov.br",
        }).isValid
      ).toBe(false);
    });
  });

  describe("Score (0-4) para o medidor", () => {
    it("fica no intervalo [0, 4] e tem rótulo", () => {
      for (const pw of [
        "",
        "abc",
        "cafe com pao de queijo",
        "Frase-Longa com 3 tipos 2026!",
      ]) {
        const r = validatePasswordStrength(pw);
        expect(r.score).toBeGreaterThanOrEqual(0);
        expect(r.score).toBeLessThanOrEqual(4);
        expect(typeof r.label).toBe("string");
      }
    });

    it("senha inválida nunca passa de 1", () => {
      expect(
        validatePasswordStrength("passwordpassword").score
      ).toBeLessThanOrEqual(1);
    });

    it("frase longa recebe score alto", () => {
      expect(
        validatePasswordStrength("cafe com pao de queijo na varanda").score
      ).toBeGreaterThanOrEqual(3);
    });
  });
});

// ─── 2. Testes de Hash de Senha (bcrypt) ─────────────────────────────────────
describe("hashPassword / verifyPassword", () => {
  it("gera hash diferente da senha original (NUNCA texto puro)", async () => {
    const password = "Nexus@2026!";
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
  });

  it("hash começa com prefixo bcrypt $2b$ (versão segura)", async () => {
    const hash = await hashPassword("Nexus@2026!");
    expect(hash.startsWith("$2b$")).toBe(true);
  });

  it("hash contém o cost factor 12 ($2b$12$)", async () => {
    const hash = await hashPassword("Nexus@2026!");
    expect(hash.startsWith("$2b$12$")).toBe(true);
  });

  it("hash tem 60 caracteres (formato bcrypt padrão)", async () => {
    const hash = await hashPassword("Nexus@2026!");
    expect(hash).toHaveLength(60);
  });

  it("dois hashes da mesma senha são diferentes (salt único por hash)", async () => {
    const password = "Nexus@2026!";
    const hash1 = await hashPassword(password);
    const hash2 = await hashPassword(password);
    // Salts diferentes → hashes diferentes
    expect(hash1).not.toBe(hash2);
  });

  it("verifyPassword retorna true para senha correta", async () => {
    const password = "Nexus@2026!";
    const hash = await hashPassword(password);
    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  it("verifyPassword retorna false para senha incorreta", async () => {
    const hash = await hashPassword("Nexus@2026!");
    const isValid = await verifyPassword("SenhaErrada@1!", hash);
    expect(isValid).toBe(false);
  });

  it("verifyPassword retorna false para senha vazia", async () => {
    const hash = await hashPassword("Nexus@2026!");
    const isValid = await verifyPassword("", hash);
    expect(isValid).toBe(false);
  });

  it("hash é compatível com bcrypt.compare nativo (interoperabilidade)", async () => {
    const password = "Nexus@2026!";
    const hash = await hashPassword(password);
    const nativeResult = await bcrypt.compare(password, hash);
    expect(nativeResult).toBe(true);
  });
});

// ─── 3. Testes de Registro de Utilizador ─────────────────────────────────────
describe("registerUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna erro quando DB não está disponível", async () => {
    vi.mocked(getDb).mockResolvedValue(null);
    const result = await registerUser(
      "test@fatec.sp.gov.br",
      "Nexus@2026!",
      "Test User"
    );
    expect(result.success).toBe(false);
    expect(result.error).toContain("indisponível");
  });

  it("rejeita senha fraca antes de acessar o banco", async () => {
    // DB não deve ser chamado se a senha é inválida
    const mockDb = { select: vi.fn() };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await registerUser(
      "test@fatec.sp.gov.br",
      "fraca",
      "Test User"
    );
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    // DB não deve ter sido consultado
    expect(mockDb.select).not.toHaveBeenCalled();
  });

  it("usa mensagem genérica quando email já existe (anti-enumeração)", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ id: 1 }]), // Email já existe
          }),
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await registerUser(
      "existente@fatec.sp.gov.br",
      "cafe com pao de queijo na varanda",
      "Test User"
    );
    expect(result.success).toBe(false);
    // SEGURANÇA: Mensagem genérica — não revela que o email existe
    expect(result.error).not.toContain("email já cadastrado");
    expect(result.error).not.toContain("já existe");
    expect(result.error).not.toContain("já está em uso");
  });
});

// ─── 4. Testes de Login (Tratamento Seguro de Erros) ─────────────────────────
describe("loginUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna erro quando DB não está disponível", async () => {
    vi.mocked(getDb).mockResolvedValue(null);
    const result = await loginUser("test@fatec.sp.gov.br", "Nexus@2026!");
    expect(result.success).toBe(false);
    expect(result.error).toContain("indisponível");
  });

  it("retorna mensagem genérica quando email não existe (anti-enumeração)", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]), // Email não encontrado
          }),
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await loginUser("naoexiste@fatec.sp.gov.br", "Nexus@2026!");
    expect(result.success).toBe(false);
    // SEGURANÇA: Mensagem idêntica à de senha errada (não revela se email existe)
    expect(result.error).toBe(LOGIN_FAILED_MSG);
  });

  it("retorna mensagem genérica quando senha está errada (anti-enumeração)", async () => {
    const realHash = await bcrypt.hash("SenhaCorreta@2026!", 4); // rounds baixo para teste
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 1,
                openId: "local_test",
                email: "test@fatec.sp.gov.br",
                name: "Test User",
                role: "aluno",
                passwordHash: realHash,
                failedLoginAttempts: 0,
                lockedUntil: null,
              },
            ]),
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await loginUser("test@fatec.sp.gov.br", "SenhaErrada@2026!");
    expect(result.success).toBe(false);
    // SEGURANÇA: Mesma mensagem para email inexistente e senha errada
    expect(result.error).toBe(LOGIN_FAILED_MSG);
  });

  it("não revela tentativas restantes quando senha está errada", async () => {
    const realHash = await bcrypt.hash("SenhaCorreta@2026!", 4);
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 1,
                openId: "local_test",
                email: "test@fatec.sp.gov.br",
                name: "Test User",
                role: "aluno",
                passwordHash: realHash,
                failedLoginAttempts: 2,
                lockedUntil: null,
              },
            ]),
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await loginUser("test@fatec.sp.gov.br", "SenhaErrada@2026!");
    expect(result.success).toBe(false);
    // SEGURANÇA: não informa tentativas restantes (isso revelaria que o e-mail existe)
    expect(result.error).toBe(LOGIN_FAILED_MSG);
    expect(result).not.toHaveProperty("remainingAttempts");
  });

  it("bloqueia conta após 5 tentativas falhadas (account lockout)", async () => {
    const realHash = await bcrypt.hash("SenhaCorreta@2026!", 4);
    let updatedData: Record<string, unknown> = {};
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 1,
                openId: "local_test",
                email: "test@fatec.sp.gov.br",
                name: "Test User",
                role: "aluno",
                passwordHash: realHash,
                failedLoginAttempts: 4, // 4 tentativas anteriores
                lockedUntil: null,
              },
            ]),
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn(data => {
          updatedData = data;
          return { where: vi.fn().mockResolvedValue(undefined) };
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    await loginUser("test@fatec.sp.gov.br", "SenhaErrada@2026!");
    // Deve ter definido lockedUntil (bloqueio de conta)
    expect(updatedData.lockedUntil).toBeDefined();
    expect(updatedData.lockedUntil).toBeInstanceOf(Date);
  });

  it("conta bloqueada recebe mensagem genérica (sem revelar o bloqueio)", async () => {
    const lockedUntil = new Date(Date.now() + 10 * 60 * 1000); // 10 min no futuro
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 1,
                openId: "local_test",
                email: "test@fatec.sp.gov.br",
                name: "Test User",
                role: "aluno",
                passwordHash: "hash",
                failedLoginAttempts: 5,
                lockedUntil,
              },
            ]),
          }),
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await loginUser("test@fatec.sp.gov.br", "qualquer");
    expect(result.success).toBe(false);
    // SEGURANÇA: conta bloqueada recebe a mesma mensagem de credenciais inválidas
    expect(result.error).toBe(LOGIN_FAILED_MSG);
    expect(result).not.toHaveProperty("lockedUntil");
  });

  it("login bem-sucedido retorna dados do utilizador sem passwordHash", async () => {
    const realHash = await bcrypt.hash("Nexus@2026!", 4);
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 42,
                openId: "local_abc123",
                email: "aluno@fatec.sp.gov.br",
                name: "Aluno Teste",
                role: "aluno",
                passwordHash: realHash,
                failedLoginAttempts: 0,
                lockedUntil: null,
              },
            ]),
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    const result = await loginUser("aluno@fatec.sp.gov.br", "Nexus@2026!");
    expect(result.success).toBe(true);
    expect(result.user).toBeDefined();
    expect(result.user?.id).toBe(42);
    expect(result.user?.email).toBe("aluno@fatec.sp.gov.br");
    // SEGURANÇA: o DTO enviado ao cliente NUNCA contém passwordHash
    expect(toSelfUser(result.user!)).not.toHaveProperty("passwordHash");
  });

  it("login bem-sucedido reseta contadores de segurança", async () => {
    const realHash = await bcrypt.hash("Nexus@2026!", 4);
    let resetData: Record<string, unknown> = {};
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 1,
                openId: "local_test",
                email: "test@fatec.sp.gov.br",
                name: "Test User",
                role: "aluno",
                passwordHash: realHash,
                failedLoginAttempts: 3,
                lockedUntil: null,
              },
            ]),
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn(data => {
          resetData = data;
          return { where: vi.fn().mockResolvedValue(undefined) };
        }),
      }),
    };
    vi.mocked(getDb).mockResolvedValue(mockDb as any);

    await loginUser("test@fatec.sp.gov.br", "Nexus@2026!");
    // Deve resetar failedLoginAttempts para 0
    expect(resetData.failedLoginAttempts).toBe(0);
    // Deve limpar lockedUntil
    expect(resetData.lockedUntil).toBeNull();
  });
});

// ─── 5. Testes de Integridade do Hash ────────────────────────────────────────
describe("Integridade e conformidade do hash bcrypt", () => {
  it("hash não contém a senha original em nenhuma forma", async () => {
    const password = "Nexus@2026!";
    const hash = await hashPassword(password);
    expect(hash).not.toContain(password);
    expect(hash).not.toContain("Nexus");
    expect(hash).not.toContain("2026");
  });

  it("senhas diferentes produzem hashes diferentes", async () => {
    const hash1 = await hashPassword("Senha1@Forte!");
    const hash2 = await hashPassword("Senha2@Forte!");
    expect(hash1).not.toBe(hash2);
  });

  it("hash é uma string de 60 caracteres (formato bcrypt)", async () => {
    const hash = await hashPassword("Nexus@2026!");
    expect(typeof hash).toBe("string");
    expect(hash.length).toBe(60);
  });

  it("formato do hash segue padrão bcrypt: $2b$12$...", async () => {
    const hash = await hashPassword("Nexus@2026!");
    // Formato: $2b$12$<22 chars salt><31 chars hash>
    expect(hash).toMatch(/^\$2b\$12\$[./A-Za-z0-9]{53}$/);
  });
});
