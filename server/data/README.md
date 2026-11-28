# Dados do servidor

## common-passwords.txt

As 10 mil senhas mais comuns, em minúsculas e sem duplicatas, usadas para recusar
senhas previsíveis no cadastro e na redefinição de senha (NIST SP 800-63B, §3.1.1.2).

- Fonte: [SecLists](https://github.com/danielmiessler/SecLists),
  `Passwords/Common-Credentials/10k-most-common.txt`.
- Licença: MIT, Copyright (c) 2018 Daniel Miessler.

Termos comuns em português ficam em `EXTRA_COMMON_PT`, em `server/auth-local.ts`.

O arquivo é lido em tempo de execução: ele precisa ser copiado junto com `dist/`
no deploy (veja o script `build`).
