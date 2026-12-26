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

5. Carregue o catálogo global de exercícios (precisa do build):

   ```bash
   pnpm run build
   ```

   ```bash
   pnpm run catalog:sync
   ```

6. Suba a API:

   ```bash
   pnpm run start:dev
   ```

A API responde em `http://localhost:3005/api/v1`. A saúde fica em `/api/v1/health` e, em `dev` e `test`, a documentação em `/api/docs`.

O frontend precisa estar na origem de `CORS_ORIGIN` e `APP_URL` (por padrão, `http://localhost:3000`).

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm run lint` | oxlint com tipos |
| `pnpm run typecheck` | TypeScript, incluindo os testes |
| `pnpm run build` | Gera `dist/` |
| `pnpm run test:unit` | Testes unitários (Vitest) |
| `pnpm run test:cov` | Unitários com cobertura e limite mínimo |
| `pnpm run test:e2e` | Integração com banco real |
| `pnpm run db:generate` | Cria uma migração a partir do schema |
| `pnpm run db:migrate` | Aplica as migrações |
| `pnpm run catalog:sync [--dry-run]` | Carrega `catalog/exercises.json`, sem sobrescrever o que o admin editou ou removeu |
| `pnpm run dev:entitlement --email <dono>` | Só local: muda plano, situação ou fim do teste |

Os testes de integração usam o banco `premiumfit_test`, ou o de `TEST_DATABASE_NAME`, cujo nome precisa terminar em `_test`. Eles apagam os dados desse banco e aplicam as migrações sozinhos.

## Operação

Comandos do operador, para pedidos de titulares e encerramento de contas. Leia antes `docs/operacao/solicitacoes-de-titulares.md`. Precisam do build.

| Comando | O que faz |
|---|---|
| `pnpm run privacy:export` | Reúne em arquivo os dados de um titular |
| `pnpm run organization:delete` | Mostra o que seria apagado e, com confirmação, exclui uma organização |
| `pnpm run admin:create <email> "<nome>"` | Cria um administrador da plataforma e mostra uma única vez a senha temporária |
| `pnpm run admin:disable <email>` | Desativa o administrador e encerra as sessões dele |
| `pnpm run admin:reset <email>` | Nova senha temporária, apaga autenticador e códigos de recuperação e encerra as sessões |

Administradores são criados e removidos só por esses comandos; não há rota nem tela para isso. O administrador tem 24 horas para entrar em `/admin`, definir a própria senha e configurar o aplicativo autenticador. Entregue a senha temporária por um canal direto. Em um container: `node scripts/admin.mjs create <email> "<nome>"`.

Sem argumentos, cada comando mostra o modo de uso. Nada é apagado automaticamente.

## Publicação

A CI (`.github/workflows/ci.yml`) executa lint, tipos, build, unitários com cobertura e integração. A imagem vai para o GitHub Container Registry, com as tags `latest` e a do commit, somente no push para a branch principal.

A imagem escuta na porta 3005 e não aplica migrações ao iniciar. A cada publicação:

1. Aplique as migrações dentro do container da nova versão:

   ```bash
   node scripts/migrate.mjs
   ```

2. Se o catálogo mudou:

   ```bash
   node scripts/catalog-sync.mjs
   ```

3. Publique o frontend da mesma versão quando a mudança afetar o contrato ou a versão dos documentos legais (`src/shared/constants/legal.ts` aqui, `src/lib/legal.ts` lá).

Os comandos do operador também estão na imagem: `node scripts/privacy-export.mjs`, `node scripts/organization-delete.mjs` e `node scripts/admin.mjs`.

Em `hml` e `prod` a API não inicia sem os campos do S3, `SUPPORT_EMAIL` e `MFA_ENCRYPTION_KEY` (32 caracteres ou mais, diferente do `JWT_SECRET`), com o `JWT_SECRET` de exemplo, com pagamento simulado ou com o bloqueio de assinatura ligado. Também exigem `TRUST_PROXY` com a quantidade de proxies à frente da API (1 ou mais) e `APP_URL` como origem `https`, sem barra no final, igual a `CORS_ORIGIN`.
