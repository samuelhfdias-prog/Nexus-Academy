import nodemailer, { type Transporter } from "nodemailer";
import { ENV } from "./env";
import { logger } from "./logger";

export type Mail = { to: string; subject: string; text: string };

/** Em testes, os e-mails ficam aqui em vez de serem enviados. */
export const mailOutboxForTests: Mail[] = [];

let transporter: Transporter | null = null;
function getTransporter() {
  if (!ENV.smtpUrl) return null;
  transporter ??= nodemailer.createTransport(ENV.smtpUrl);
  return transporter;
}

export function isMailConfigured() {
  return Boolean(ENV.smtpUrl);
}

/**
 * Envia um e-mail. Nunca lança: falhas de envio são registradas e o chamador
 * segue (ex.: o pedido de redefinição sempre responde igual, por segurança).
 *
 * Com SMTP_URL: envia por SMTP (inclusive em testes; ver mailer.test.ts).
 * Sem SMTP_URL:
 * - testes: guarda em `mailOutboxForTests`;
 * - desenvolvimento: registra o conteúdo no log (para copiar o link);
 * - produção: registra apenas um aviso SEM o conteúdo. Nesse caso, o admin
 *   pode gerar o link de redefinição pelo painel.
 */
export async function sendMail(mail: Mail): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    if (ENV.isTest) {
      mailOutboxForTests.push(mail);
      return true;
    }
    if (ENV.isProduction) {
      logger.warn(
        { subject: mail.subject },
        "SMTP_URL não configurado: e-mail não enviado"
      );
    } else {
      logger.info(
        { to: "[dev]", subject: mail.subject, text: mail.text },
        "E-mail (dev, não enviado)"
      );
    }
    return false;
  }
  try {
    await t.sendMail({ from: ENV.mailFrom, ...mail });
    return true;
  } catch (err) {
    logger.error({ err, subject: mail.subject }, "Falha ao enviar e-mail");
    return false;
  }
}
