# Melhorias da Refatoração

## Fase 0

- Criada a política de idioma e qualidade em `docs/CONVENCOES.md`.
- Registrado o baseline real da suíte em `docs/RELATORIO_TESTES.md`.
- Separados os testes entre servidor e cliente com workspace do Vitest.
- Adicionado o comando `pnpm verificar` para rodar lint, tipos e testes em sequência.
- Criado o primeiro teste de cliente com jsdom e React Testing Library.
- Adicionados testes de caracterização para jornadas centrais: cadastro/login local, criação de projeto por professor, proposta de aluno, aprovação de proposta e solicitação de participação.
- Ativadas opções mais rígidas de TypeScript para reduzir acessos indefinidos e objetos com campos opcionais ambíguos.
- Adicionado ESLint como guarda inicial de qualidade, mantendo avisos herdados como dívida técnica documentada.
- Criado `.env.example` para orientar configuração local sem expor segredos reais.
- Removido o coletor de debug do Manus que estava versionado dentro de `client/public/__manus__/`.

## Dívidas técnicas registradas

- Reduzir os 72 avisos atuais do lint em fases menores, sem misturar isso com mudanças funcionais grandes.
- Dividir o bundle principal do cliente, pois o build de produção ainda alerta arquivo JavaScript acima de 500 kB.
- Avançar para a Fase 1 com foco em autenticação, papéis e exposição segura dos dados do usuário.
