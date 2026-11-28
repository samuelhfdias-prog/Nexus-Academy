/**
 * Envio real por SMTP com o nodemailer, contra um servidor SMTP mínimo local.
 * Garante que atualizações do nodemailer (ex.: 7 → 10) não quebrem o envio:
 * os demais testes usam a caixa em memória e não exercitam o SMTP.
 */
import net from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let server: net.Server;
const received: { from?: string; to: string[]; data: string } = {
  to: [],
  data: "",
};

beforeAll(async () => {
  server = net.createServer(socket => {
    let inData = false;
    let buffer = "";
    socket.write("220 teste ESMTP\r\n");
    socket.on("data", chunk => {
      buffer += chunk.toString("utf8");
      let idx: number;
      while ((idx = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        if (inData) {
          if (line === ".") {
            inData = false;
            socket.write("250 OK mensagem aceita\r\n");
          } else received.data += line + "\n";
          continue;
        }
        const cmd = line.slice(0, 4).toUpperCase();
        if (cmd === "EHLO" || cmd === "HELO")
          socket.write("250-teste\r\n250 OK\r\n");
        else if (cmd === "MAIL") {
          received.from = line;
          socket.write("250 OK\r\n");
        } else if (cmd === "RCPT") {
          received.to.push(line);
          socket.write("250 OK\r\n");
        } else if (cmd === "DATA") {
          inData = true;
          socket.write("354 envie\r\n");
        } else if (cmd === "QUIT") {
          socket.end("221 tchau\r\n");
        } else socket.write("250 OK\r\n");
      }
    });
  });
  await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as net.AddressInfo;
  process.env.SMTP_URL = `smtp://127.0.0.1:${port}/?ignoreTLS=true`;
  process.env.MAIL_FROM = "Nexus Teste <nao-responda@teste.dev>";
});

afterAll(() => server.close());

describe("mailer (SMTP real)", () => {
  it("entrega a mensagem ao servidor SMTP", async () => {
    const { sendMail, mailOutboxForTests } = await import("./_core/mailer");
    const ok = await sendMail({
      to: "aluno@teste.dev",
      subject: "Redefinição de senha",
      text: "Seu link: http://localhost/redefinir-senha?token=abc",
    });
    expect(ok).toBe(true);
    expect(mailOutboxForTests).toHaveLength(0);
    expect(received.from).toContain("nao-responda@teste.dev");
    expect(received.to.join()).toContain("aluno@teste.dev");
    expect(received.data).toContain("redefinir-senha?token=abc");
    expect(received.data).toMatch(/Subject: =\?UTF-8\?|Subject: Redefini/);
  });

  it("falha de conexão não lança: retorna false (o fluxo de redefinição segue igual)", async () => {
    const { sendMail } = await import("./_core/mailer");
    server.close();
    const ok = await sendMail({ to: "x@teste.dev", subject: "x", text: "x" });
    expect(ok).toBe(false);
  });
});
