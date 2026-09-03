# Arquitetura do Nexus Academic

## Decisões da Fase 1

### Usuário público como DTO

O servidor nunca deve devolver o registro bruto da tabela `users` para o navegador. A resposta de sessão usa `toPublicUser`, em `shared/dto/user.ts`, para expor apenas campos de perfil e ocultar `passwordHash`, tentativas de login e dados de bloqueio.

**Troca feita:** há uma pequena camada a mais de mapeamento, mas ela reduz muito o risco de vazamento por descuido em novas rotas.

### Busca de projetos com FTS5

A busca pública de projetos passou a usar uma tabela virtual FTS5 (`projects_fts`) com tokenizer `unicode61 remove_diacritics 2`. Isso permite encontrar termos com diferenças de caixa e acento, como `inovacao` encontrando `Inovação`.

Para proteger bancos locais antigos, o repositório cria o índice FTS de forma idempotente quando a busca é usada. A migration `drizzle/0002_projects_fts.sql` deixa a estrutura explícita para ambientes novos.

**Troca feita:** a Fase 1 adiciona uma criação defensiva em runtime. Na Fase 3, o modelo de dados deve consolidar a busca e auditoria em migrations formais.

### Dashboard por escopo de papel

O painel deixou de usar métricas globais para qualquer usuário autenticado:

- aluno vê projetos públicos aprovados e projetos em que participa ou é dono;
- professor vê projetos públicos aprovados e projetos próprios;
- admin vê todos os projetos.

**Troca feita:** a consulta ficou um pouco mais específica, mas evita exposição administrativa para usuários comuns.

### Segurança HTTP

O Express agora aplica:

- `helmet` para cabeçalhos de segurança;
- CORS explícito com lista de origens permitidas;
- `express-rate-limit` nas rotas HTTP de autenticação local;
- `pino`/`pino-http` para logs estruturados;
- `GET /saude` para verificar processo e banco;
- `errorFormatter` no tRPC com `correlationId`.

Em produção, o `JWT_SECRET` precisa existir e ter pelo menos 32 caracteres. O segredo local padrão só é aceito fora de produção.

**Troca feita:** CORS sem configuração em produção não libera origens de terceiros. Para frontends externos, `CORS_ORIGINS` precisa ser preenchido explicitamente.
