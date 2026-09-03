# Convenções do Nexus Academic

## Política de idioma

O Nexus Academic usa português brasileiro para tudo que comunica domínio, decisão de produto ou experiência de usuário.

Devem ficar em PT-BR:

- textos visíveis na interface;
- mensagens de erro que chegam ao usuário;
- documentação, comentários e JSDoc;
- nomes de arquivos, componentes, funções, tipos e variáveis de domínio quando forem refatorados;
- mensagens de commit e nomes de testes.

Devem permanecer em inglês:

- APIs de framework ou biblioteca, como `useState`, `onClick`, `className`, `query`, `mutation`, `middleware` e `router`;
- nomes físicos de tabelas e colunas existentes no banco, para evitar migração destrutiva;
- arquivos de configuração, como `package.json`, `vite.config.ts`, `tsconfig.json` e `drizzle.config.ts`;
- termos técnicos que o time naturalmente usaria em inglês, como `commit`, `build`, `deploy`, `hash`, `token`, `cookie`, `endpoint` e `log`.

Regra prática: se uma pessoa desenvolvedora brasileira diria aquilo em português numa conversa normal de time, o código novo deve usar português. Se ela diria em inglês mesmo falando português, mantemos em inglês.

## Qualidade

- Toda mudança de regra de negócio precisa de teste.
- Funcionalidade visível precisa ter comportamento real, não apenas link ou card decorativo.
- Refatorações devem ser incrementais, com commits pequenos e rastreáveis.
- O comando local de referência é `pnpm verificar`.
