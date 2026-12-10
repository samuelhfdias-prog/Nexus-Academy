import { Link } from "wouter";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { trpc } from "@/lib/trpc";
import { PRIVACY_POLICY_VERSION, RETENTION_DAYS } from "@shared/privacy";

/**
 * Política de Privacidade (LGPD, Lei 13.709/2018).
 *
 * O texto descreve o que o sistema de fato faz (campos coletados, prazos da
 * rotina de retenção, trilha de auditoria). Antes de usar com dados reais, a
 * instituição deve revisá-lo com o jurídico e designar o encarregado (DPO).
 */

function dias(n: number) {
  if (n % 365 === 0) {
    const anos = n / 365;
    return anos === 1 ? "1 ano" : `${anos} anos`;
  }
  if (n >= 180 && n <= 183) return "6 meses";
  return `${n} dias`;
}

function versaoLegivel(v: string) {
  const [y, m, d] = v.split("-");
  return d && m && y ? `${d}/${m}/${y}` : v;
}

const DADOS = [
  {
    categoria: "Cadastro",
    campos: "Nome, e-mail institucional, senha (guardada só como hash bcrypt)",
    finalidade: "Identificar você e permitir o acesso",
  },
  {
    categoria: "Perfil acadêmico (opcional)",
    campos: "Instituição, curso, semestre, biografia, competências",
    finalidade:
      "Mostrar seu perfil a orientadores e recomendar projetos compatíveis",
  },
  {
    categoria: "Participação em projetos",
    campos:
      "Pedidos de participação, propostas, tarefas, horas de dedicação, comprovações (links) e comprovantes emitidos",
    finalidade:
      "Gerir os projetos de PD&I e comprovar a participação (horas complementares, bolsas, relatórios)",
  },
  {
    categoria: "Financeiro do projeto",
    campos: "Orçamento e gastos lançados por orientadores",
    finalidade: "Prestação de contas do projeto",
  },
  {
    categoria: "Registros de acesso e auditoria",
    campos:
      "Data e hora, ação realizada, quem fez e, nos eventos de acesso, o endereço IP",
    finalidade:
      "Segurança da conta, apuração de incidentes e prestação de contas (Marco Civil da Internet, art. 15)",
  },
];

const DIREITOS = [
  ["Confirmação e acesso", "veja e baixe seus dados em Perfil → Privacidade"],
  [
    "Portabilidade",
    "o arquivo baixado é JSON, legível por pessoas e por outros sistemas",
  ],
  ["Correção", "edite o perfil a qualquer momento"],
  [
    "Eliminação",
    "exclua a conta em Perfil → Privacidade (veja abaixo o que é preservado)",
  ],
  [
    "Informação sobre compartilhamento",
    "descrita na seção Compartilhamento desta página",
  ],
  [
    "Revisão e oposição",
    "fale com o encarregado; a recomendação de projetos é explicável e não decide nada sozinha",
  ],
] as const;

export default function Privacidade() {
  const { data: info } = trpc.privacy.info.useQuery(undefined, {
    staleTime: 60 * 60_000,
  });
  const r = info?.retentionDays ?? RETENTION_DAYS;
  const version = info?.version ?? PRIVACY_POLICY_VERSION;
  const dpoConfigurado = Boolean(info?.dpoEmail);

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted pt-10 pb-16">
        <article className="container max-w-3xl">
          <header className="mb-8">
            <p className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 mb-2">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              LGPD · Lei nº 13.709/2018
            </p>
            <h1 className="text-3xl font-extrabold text-foreground">
              Política de Privacidade
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              Versão de {versaoLegivel(version)}. Quando ela mudar, você verá um
              aviso ao entrar.
            </p>
          </header>

          {import.meta.env.VITE_DEMO_MODE === "1" && (
            <p
              role="note"
              className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            >
              Este endereço é uma <strong>demonstração</strong>: o banco é
              apagado periodicamente e não deve receber dados reais.
            </p>
          )}

          <div className="space-y-6 rounded-2xl border border-border bg-white p-6 shadow-sm text-sm leading-relaxed text-foreground [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-2 [&_h2]:mb-2 [&_p]:text-foreground/90">
            <section aria-labelledby="pp-controlador">
              <h2 id="pp-controlador">1. Quem trata seus dados</h2>
              <p>
                Controlador:{" "}
                <strong>{info?.controller ?? "a instituição de ensino"}</strong>
                .
              </p>
              {dpoConfigurado ? (
                <p>
                  Encarregado (DPO): {info?.dpoName ?? "Encarregado de dados"} —{" "}
                  <a
                    className="text-brand-700 underline underline-offset-2"
                    href={`mailto:${info?.dpoEmail}`}
                  >
                    {info?.dpoEmail}
                  </a>
                </p>
              ) : (
                <p className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-950">
                  <AlertTriangle
                    className="w-4 h-4 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  O encarregado pelo tratamento de dados ainda não foi informado
                  nesta instalação. Até lá, use o contato institucional no
                  rodapé.
                </p>
              )}
            </section>

            <section aria-labelledby="pp-dados">
              <h2 id="pp-dados">2. Que dados coletamos e para quê</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <caption className="sr-only">
                    Categorias de dados, campos e finalidades
                  </caption>
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className="py-2 pr-3">
                        Categoria
                      </th>
                      <th scope="col" className="py-2 pr-3">
                        Dados
                      </th>
                      <th scope="col" className="py-2">
                        Finalidade
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {DADOS.map(d => (
                      <tr
                        key={d.categoria}
                        className="border-b border-border/60 align-top"
                      >
                        <th scope="row" className="py-2 pr-3 font-semibold">
                          {d.categoria}
                        </th>
                        <td className="py-2 pr-3">{d.campos}</td>
                        <td className="py-2">{d.finalidade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2">
                Não pedimos data de nascimento, CPF, endereço, telefone nem
                dados sensíveis (art. 5º, II). Não escreva esse tipo de
                informação na biografia.
              </p>
            </section>

            <section aria-labelledby="pp-bases">
              <h2 id="pp-bases">3. Bases legais</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Execução de políticas públicas e atribuições legais da
                  instituição de ensino (art. 7º, III, e art. 23): gestão de
                  projetos de PD&I e registros acadêmicos.
                </li>
                <li>
                  Cumprimento de obrigação legal (art. 7º, II): guarda dos
                  registros de acesso e prestação de contas.
                </li>
                <li>
                  Exercício regular de direitos (art. 7º, VI) e legítimo
                  interesse em segurança (art. 7º, IX): trilha de auditoria.
                </li>
              </ul>
            </section>

            <section aria-labelledby="pp-compart">
              <h2 id="pp-compart">4. Compartilhamento</h2>
              <p>
                Não vendemos nem cedemos dados. Quem os vê dentro da plataforma:
                professores e administradores podem ver o perfil acadêmico; o
                orientador de um projeto vê também o e-mail de quem pede para
                participar dele, para poder responder. Colegas de projeto veem o
                perfil acadêmico (nome, curso, competências), sem e-mail. Na
                página de um projeto público aparecem o nome e o papel de quem
                integra a equipe; o perfil completo de alunos não é aberto a
                visitantes, e o e-mail nunca é exibido publicamente.
              </p>
              <p>
                Operadores de infraestrutura (hospedagem e banco de dados)
                tratam os dados apenas para manter o serviço no ar. O código de
                verificação de um comprovante, se você o divulgar, permite a
                quem o tiver conferir nome, projetos e horas desse comprovante.
              </p>
            </section>

            <section aria-labelledby="pp-retencao">
              <h2 id="pp-retencao">5. Por quanto tempo guardamos</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Conta e histórico acadêmico: enquanto a conta existir. Ao
                  excluí-la, os dados pessoais são apagados ou anonimizados.
                </li>
                <li>
                  IP dos registros de acesso: {dias(r.auditIp)}; depois é
                  apagado.
                </li>
                <li>Trilha de auditoria (sem IP): {dias(r.auditRows)}.</li>
                <li>
                  Notificações: {dias(r.notificationsRead)} depois de lidas e no
                  máximo {dias(r.notificationsAll)}.
                </li>
                <li>
                  Pedidos de participação recusados: {dias(r.closedRequests)}.
                </li>
                <li>
                  Links de redefinição de senha: {dias(r.resetTokens)} após
                  usados ou vencidos.
                </li>
              </ul>
            </section>

            <section aria-labelledby="pp-direitos">
              <h2 id="pp-direitos">6. Seus direitos (art. 18)</h2>
              <ul className="list-disc pl-5 space-y-1">
                {DIREITOS.map(([d, como]) => (
                  <li key={d}>
                    <strong>{d}</strong>: {como}.
                  </li>
                ))}
              </ul>
              <p className="mt-2">
                <strong>O que a exclusão preserva.</strong> Horas já aprovadas e
                lançamentos financeiros continuam no projeto, ligados a
                &ldquo;Usuário removido&rdquo;, porque fazem parte da prestação
                de contas (art. 16). Comprovantes emitidos são revogados e
                deixam de mostrar seu nome. A trilha de auditoria guarda o
                registro da exclusão.
              </p>
              <p>
                Pedidos que não puder fazer pela plataforma: fale com o
                encarregado. Você também pode reclamar à Autoridade Nacional de
                Proteção de Dados (ANPD).
              </p>
            </section>

            <section aria-labelledby="pp-cookies">
              <h2 id="pp-cookies">7. Cookies</h2>
              <p>
                Usamos um único cookie, essencial, que mantém sua sessão
                (HttpOnly, não acessível a scripts). Não há cookies de
                publicidade nem de rastreamento de terceiros.
              </p>
            </section>

            <section aria-labelledby="pp-seguranca">
              <h2 id="pp-seguranca">8. Segurança e incidentes</h2>
              <p>
                Senhas com bcrypt, sessão revogável, limite de tentativas,
                controle de acesso por papel e trilha de auditoria imutável. Se
                houver incidente que possa causar risco ou dano relevante, a
                instituição comunicará a ANPD e as pessoas afetadas (art. 48).
              </p>
            </section>

            <section aria-labelledby="pp-menores">
              <h2 id="pp-menores">9. Menores de idade</h2>
              <p>
                A plataforma é voltada a estudantes do ensino superior. Quem
                tiver menos de 18 anos deve se cadastrar com autorização do
                responsável legal (art. 14).
              </p>
            </section>
          </div>

          <p className="mt-6 text-sm text-muted-foreground">
            Já tem conta? Seus dados e a exclusão estão em{" "}
            <Link
              href="/perfil"
              className="text-brand-700 underline underline-offset-2"
            >
              Perfil → Privacidade e seus dados
            </Link>
            .
          </p>
        </article>
      </div>
    </AppLayout>
  );
}
