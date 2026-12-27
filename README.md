# Premium Fit — API

API REST em NestJS (Fastify), com PostgreSQL, Drizzle ORM e Zod. Os princípios do código estão em `docs/backend-principios.md`, na raiz do produto.

## Instalação

Requisitos: Node.js 22 ou superior, pnpm 10 ou superior e PostgreSQL 16.

1. Instale as dependências:

   ```bash
   pnpm install
   ```

2. Tenha um PostgreSQL com um banco para desenvolvimento e outro para os testes de integração. Com Docker:

   ```bash
   docker run -d --name premiumfit-postgres -p 5432:5432 -e POSTGRES_USER=premiumfit -e POSTGRES_PASSWORD=senha-local -e POSTGRES_DB=premiumfit postgres:16-alpine
   ```

   ```bash
   docker exec premiumfit-postgres createdb -U premiumfit premiumfit_test
   ```

3. Crie o `.env`:

   ```bash
   cp .env.example .env
   ```

   Ajuste `DATABASE_PASSWORD` e, se necessário, os demais campos. Cada um está explicado no arquivo. Em `dev`, os e-mails vão para o log e os arquivos para `uploads/`.

4. Crie as tabelas:

   ```bash
   pnpm run db:migrate
   ```

5. Carregue o catálogo de exercícios e as animações (precisa do build; a primeira vez baixa cerca de 10 MB do GitHub):

   ```bash
   pnpm run build
   ```

   ```bash
   pnpm run seed
   ```

6. Suba a API:

   ```bash
   pnpm run start:dev
   ```

A API responde em `http://localhost:3005/api/v1`. A saúde fica em `/api/v1/health` e, em `dev` e `test`, a documentação em `/api/docs`.

O frontend precisa estar na origem de `CORS_ORIGIN` e `APP_URL` (por padrão, `http://localhost:3000`).

## Scripts

Os da tabela "Banco, catálogo e arquivos" e os de "Operação" (exceto `db:*`) usam o código compilado: rode `pnpm run build` antes, e de novo depois de mudar o código. Todos leem o `.env`.

### Desenvolvimento

| Comando | Para que serve | Quando rodar |
|---|---|---|
| `pnpm run start:dev` | Sobe a API e recarrega a cada mudança | No dia a dia |
| `pnpm run start:debug` | O mesmo, aceitando um depurador | Para investigar com pontos de parada |
| `pnpm run start` | Sobe a API uma vez, sem recarregar | Raramente: conferir a partida |
| `pnpm run build` | Gera `dist/` | Antes dos scripts que dependem dele e na publicação |
| `pnpm run start:prod` | Sobe a API a partir de `dist/` | Para testar o resultado do build; a imagem usa `node dist/main.js` |
| `pnpm run lint` | oxlint com tipos | Antes de cada commit |
| `pnpm run typecheck` | TypeScript, incluindo os testes | Antes de cada commit |
| `pnpm run format` | Prettier em todo `src/` e `test/` | Com cuidado: reescreve arquivos que você não mudou. Para um só, `pnpm exec prettier --write <arquivo>` |

### Testes

| Comando | Para que serve | Quando rodar |
|---|---|---|
| `pnpm run test:unit` (ou `test`) | Testes unitários (Vitest) | Depois de qualquer mudança no backend |
| `pnpm run test:e2e` | Integração com banco real | Ao mudar rotas, banco, migrações ou a ligação entre módulos |
| `pnpm run test:cov` | Unitários com cobertura e limite mínimo | Antes de publicar; a CI roda |
| `pnpm run test:watch` | Testes repetidos a cada mudança | Enquanto escreve um teste |
| `pnpm run test:debug` | Testes com depurador, um arquivo por vez | Para investigar um teste que falha |

Os testes de integração usam o banco `premiumfit_test`, ou o de `TEST_DATABASE_NAME`, cujo nome precisa terminar em `_test`. Eles apagam os dados desse banco e aplicam as migrações sozinhos.

### Banco, catálogo e arquivos

| Comando | Para que serve | Quando rodar |
|---|---|---|
| `pnpm run db:generate` | Cria uma migração a partir do schema | Depois de mudar `src/config/database/schema/`; confira o SQL e versione |
| `pnpm run db:migrate` | Aplica as migrações pendentes | Na instalação, ao baixar código com migração nova e a cada publicação, antes de a API atender |
| `pnpm run seed` | Carrega `catalog/exercises.json` e envia uma animação por exercício ao armazenamento | Na criação de um ambiente e quando o catálogo ou as animações mudarem |
| `pnpm run catalog:sync` | Só os dados dos exercícios, sem mídia e sem rede | Quando mudaram apenas textos do catálogo. O `seed` já faz isso |
| `pnpm run media:thumbnails` | Gera a miniatura das imagens que ainda não têm | Uma vez, em ambientes com imagens enviadas antes das miniaturas existirem |

`seed`, `catalog:sync` e `media:thumbnails` podem ser repetidos: o que já foi feito não é refeito. `seed` e `catalog:sync` nunca sobrescrevem um exercício que o administrador editou nem recriam um que ele removeu.

Opções do `seed`:

- `--dry-run`: mostra o que faria, sem baixar, enviar ou gravar.
- `--source <pasta>`: usa uma cópia já extraída de [free-exercise-3d](https://github.com/webmatehq/free-exercise-3d), sem rede.
- `SEED_CACHE_DIR`: onde guardar os downloads (padrão `.seed-cache/`).

Se algum arquivo falhar, o comando informa qual e termina com erro; rode de novo para completar. Os arquivos vão para `uploads/` em `dev` e para o S3 em `hml` e `prod`. A correspondência entre exercício e animação está em `catalog/media.json`, e a versão baixada, em `catalog/animations.lock.json`.

`drizzle-kit` também está em `db:push`, `db:pull` e `db:export`. **Não use `db:push`**: ele altera o banco sem criar migração. `db:pull` (lê o schema do banco) e `db:export` (imprime o SQL do schema) servem só para consulta. `db:migrate:runtime` é o mesmo que `db:migrate`.

### Só em desenvolvimento

| Comando | Para que serve | Quando rodar |
|---|---|---|
| `pnpm run dev:entitlement --email <dono> [--plan …] [--status …]` | Muda o plano ou a situação de uma organização local | Para testar limites e situações de assinatura sem cobrança |

Ele recusa banco que não seja local e não vai para a imagem.

## Operação

Comandos do operador da plataforma. Sem argumentos, cada um mostra o modo de uso. Só os registros de acesso são apagados automaticamente, aos 6 meses, pela própria API.

| Comando | Para que serve | Quando rodar |
|---|---|---|
| `pnpm run admin:create <email> "<nome>"` | Cria um administrador e mostra uma única vez a senha temporária | No primeiro acesso de um ambiente ou para um novo administrador |
| `pnpm run admin:disable <email>` | Desativa o administrador e encerra as sessões | Quando alguém deixa a função ou há suspeita de acesso indevido |
| `pnpm run admin:reset <email>` | Nova senha temporária; apaga autenticador e códigos e encerra as sessões | Senha ou autenticador perdidos, ou troca de `MFA_ENCRYPTION_KEY` |
| `pnpm run organization:slug <id> <endereco>` | Troca o endereço público de uma organização; sem `--confirm`, só mostra o impacto | Caso excepcional pedido pelo personal |
| `pnpm run privacy:export (--student <id> \| --organization <id>) --out <arquivo>` | Reúne em arquivo os dados de um titular | Pedido de acesso ou portabilidade |
| `pnpm run access-records:export` | Reúne em arquivo os registros de acesso de uma conta ou de um IP e anota a leitura | Ordem judicial, pedido de preservação ou pedido da própria pessoa |
| `pnpm run organization:delete <id>` | Mostra o que seria apagado; com `--confirm "<nome>"`, exclui de vez | Pedido de exclusão da conta. `--files-only` repete só a remoção dos arquivos |

Leia antes os guias em `docs/operacao/`, na raiz do produto: `administradores.md`, `troca-de-endereco.md`, `solicitacoes-de-titulares.md`, `registros-de-acesso.md` e `backup-e-restauracao.md`.

Administradores são criados e removidos só por esses comandos; não há rota nem tela para isso. O administrador tem 24 horas para entrar em `/admin`, definir a própria senha e configurar o aplicativo autenticador. Entregue a senha temporária por um canal direto.

No container não há `pnpm run`: use o arquivo, por exemplo `node scripts/admin.mjs create <email> "<nome>"`, `node scripts/organization-slug.mjs`, `node scripts/privacy-export.mjs`, `node scripts/access-records-export.mjs` ou `node scripts/organization-delete.mjs`.

## Publicação

A CI (`.github/workflows/ci.yml`) executa lint, tipos, build, unitários com cobertura e integração. A imagem vai para o GitHub Container Registry, com as tags `latest` e a do commit, somente no push para a branch principal.

A imagem escuta na porta 3005 e não aplica migrações ao iniciar. A cada publicação:

1. Aplique as migrações dentro do container da nova versão:

   ```bash
   node scripts/migrate.mjs
   ```

2. No primeiro deploy, ou se o catálogo ou as animações mudaram:

   ```bash
   node scripts/seed.mjs
   ```

3. Publique o frontend da mesma versão quando a mudança afetar o contrato ou a versão dos documentos legais (`src/shared/constants/legal.ts` aqui, `src/lib/legal.ts` lá).

Os demais scripts de operação também estão na imagem (ver "Operação").

Em `hml` e `prod` a API não inicia sem os campos do S3, `SUPPORT_EMAIL` e `MFA_ENCRYPTION_KEY` (32 caracteres ou mais, diferente do `JWT_SECRET`), com o `JWT_SECRET` de exemplo, com pagamento simulado ou com o bloqueio de assinatura ligado. Também exigem `TRUST_PROXY` com a quantidade de proxies à frente da API (1 ou mais) e `APP_URL` como origem `https`, sem barra no final, igual a `CORS_ORIGIN`. Sem `CLIENT_PORT_HEADER`, a API inicia, mas avisa que os registros de acesso ficam sem a porta de origem.
