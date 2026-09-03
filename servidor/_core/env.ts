import { z } from "zod";

const LOCAL_COOKIE_SECRET = "default_local_secret_for_dev_only";

const envSchema = z
  .object({
    BUILT_IN_FORGE_API_KEY: z.string().optional(),
    BUILT_IN_FORGE_API_URL: z.string().optional(),
    CORS_ORIGINS: z.string().optional(),
    DATABASE_URL: z.string().optional(),
    JWT_SECRET: z.string().optional(),
    LOG_LEVEL: z.string().optional(),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .optional()
      .default("development"),
    OAUTH_SERVER_URL: z.string().optional(),
    OWNER_OPEN_ID: z.string().optional(),
    VITE_APP_ID: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: "custom",
        message:
          "JWT_SECRET é obrigatório em produção e precisa ter pelo menos 32 caracteres.",
        path: ["JWT_SECRET"],
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map(issue => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");

  throw new Error(`Configuração de ambiente inválida. ${details}`);
}

const rawEnv = parsedEnv.data;

export const ENV = {
  appId: rawEnv.VITE_APP_ID || "nexus_academic_dev",
  cookieSecret: rawEnv.JWT_SECRET || LOCAL_COOKIE_SECRET,
  corsOrigins: rawEnv.CORS_ORIGINS ?? "",
  databaseUrl: rawEnv.DATABASE_URL || "file:./sqlite.db",
  oAuthServerUrl: rawEnv.OAUTH_SERVER_URL ?? "",
  ownerOpenId: rawEnv.OWNER_OPEN_ID ?? "",
  isProduction: rawEnv.NODE_ENV === "production",
  forgeApiUrl: rawEnv.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: rawEnv.BUILT_IN_FORGE_API_KEY ?? "",
};
