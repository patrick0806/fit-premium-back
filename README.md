<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test:unit

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Desenvolvimento local

Pré-requisitos: Node.js 22, pnpm e uma instância PostgreSQL local. Copie `.env.example` para `.env` e substitua os placeholders por valores locais. Não versione `.env` nem use credenciais reais em arquivos de exemplo.

O backend e as migrations montam a conexão PostgreSQL a partir de `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD` e `DATABASE_NAME`. Configure esses campos no `.env` com os dados do PostgreSQL local.

Na pasta `apps/backend`, aplique as migrations e inicie a API:

```bash
pnpm install
pnpm run db:migrate
pnpm run start:dev
```

Em desenvolvimento, as imagens enviadas (logo e fotos da página) ficam em `apps/backend/uploads/` (fora do Git); em `hml` e `prod` vão para um bucket S3 privado, configurado pelas variáveis `S3_*` do `.env.example`.

A API fica em `http://localhost:3005`; rotas versionadas usam `/api/v1` (por exemplo, `http://localhost:3005/api/v1/auth/sign-in`). A base URL que o frontend deve configurar é `http://localhost:3005/api/v1`. A referência Scalar fica em `http://localhost:3005/api/docs`; o health check fica em `http://localhost:3005/api/v1/health`.

`pnpm run db:migrate` e `pnpm run db:migrate:runtime` executam `scripts/migrate.mjs` sobre `src/config/database/migrations`. O comando é idempotente: executá-lo novamente não reaplica migrations já registradas. No container, a mesma rotina usa `/app/migrations`, copiada durante o build. O container não migra no `CMD`; execute `node scripts/migrate.mjs` como etapa de pré-deploy antes de iniciar réplicas.

A migration `students_and_invitations` passa a exigir telefone único entre as contas de personal e entre os alunos de uma mesma organização. Se houver repetição ela falha sem alterar nada. Encontre os registros com a consulta abaixo, corrija ou remova o telefone de um deles (com a confirmação de quem é o número) e rode a migration novamente:

```sql
SELECT 'users' AS tabela, id, organization_id
FROM users
WHERE phone_number IN (
  SELECT phone_number FROM users GROUP BY phone_number HAVING count(*) > 1
)
UNION ALL
SELECT 'students', id, organization_id
FROM students
WHERE (organization_id, phone_number) IN (
  SELECT organization_id, phone_number FROM students
  GROUP BY organization_id, phone_number HAVING count(*) > 1
);
```

## Exercícios em desenvolvimento

O catálogo global é carregado a partir de `catalog/exercises.json`, depois do build e das migrations:

```bash
pnpm run build
pnpm run catalog:sync --dry-run
pnpm run catalog:sync
```

Na imagem de produção, rode `node scripts/catalog-sync.mjs` como etapa de deploy, depois das migrations. Os arquivos enviados aos exercícios ficam em `uploads/` em desenvolvimento, servidos por endereços assinados em `/api/v1/files`.

## Treinos em desenvolvimento

Modelos ficam em `/api/v1/organization/training-templates`, o plano de um aluno em `/api/v1/organization/students/<id>/training-plan` e a consulta do aluno em `/api/v1/student/training-plan`. As tabelas vêm da migration `training_plans`; aplique as migrations antes de subir a API.

## Alunos em desenvolvimento

Com `NODE_ENV=dev`, os e-mails não são enviados: aparecem no log da API, inclusive os links de convite (`/aluno/<código>/convite`) e de senha. `APP_URL` precisa apontar para o frontend.

## Plano e assinatura em desenvolvimento

Para testar limite de alunos e bloqueio sem provedor de pagamento, altere a assinatura de uma organização local pelo e-mail do dono:

```bash
pnpm run dev:entitlement --email dono@example.com --plan STANDARD
pnpm run dev:entitlement --email dono@example.com --status EXPIRED
pnpm run dev:entitlement --email dono@example.com --status TRIAL --trial-ends-at 2027-01-08T12:00:00Z
```

O bloqueio só vale com `SUBSCRIPTION_ENFORCED_FROM` preenchida (instante ISO no passado, por exemplo `2026-01-01T00:00:00Z`) e a API reiniciada. O limite de alunos vale sempre.

O comando exige `NODE_ENV` igual a `dev` ou `test` e banco em `localhost`, recusa plano menor do que os alunos ativos e não é copiado para a imagem de produção. Não use um `.env` local com túnel para um banco remoto.

## Testes de integração

`pnpm run test:e2e` usa um PostgreSQL real, em um banco exclusivo cujo nome termina em `_test`. O banco é apagado entre os testes, e a suíte se recusa a rodar em qualquer outro nome.

1. Tenha o PostgreSQL local rodando, com o `.env` apontando para ele (host, porta, usuário e senha).
2. Crie o banco uma única vez:

   ```bash
   psql -h localhost -U <usuario> -d postgres -c "create database premiumfit_test"
   ```

   Se o PostgreSQL estiver em um container: `docker exec <container> psql -U <usuario> -d postgres -c "create database premiumfit_test"`.
3. Rode `pnpm run test:e2e`. As migrations são aplicadas automaticamente, os e-mails ficam em memória e nada é enviado.

Para usar outro banco, defina `TEST_DATABASE_NAME` (também terminado em `_test`).

### GitHub Actions

Every pull request targeting `master` runs the `Unit tests` check. Integration tests are intentionally not part of this required check because they need external infrastructure and credentials.

After the first workflow run, configure the repository branch protection/ruleset for `master` and mark `Unit tests` as a required status check. Also enable the option that requires the branch to be up to date before merging if that is desired by the team.

After a successful merge to `master`, the workflow builds and publishes the API image to GitHub Container Registry:

```text
ghcr.io/<owner>/<repository>:latest
```

The workflow uses the built-in `GITHUB_TOKEN`; no registry secret is required. The repository/package must allow GitHub Actions to write packages.

### Docker

Build and run the API locally:

```bash
docker build -t api .
docker run --env-file .env -p 3005:3005 api
```

The API listens on `0.0.0.0:3005` inside the container. Its base URL is `http://localhost:3005/api`, and the API reference is available at `http://localhost:3005/api/docs`.

The container still requires the environment variables listed in `.env`; the database, mail, AWS and Mercado Pago services are not bundled into the image.

No Coolify, configure o Build Pack como `Dockerfile` para usar a imagem deste projeto. Se utilizar o Railpack, mantenha `NODE_ENV=prod` como variável somente de runtime, não disponível durante o build.

No Coolify, configure o comando de pré-deploy como `node scripts/migrate.mjs` para aplicar as migrations antes de iniciar uma nova versão. Use o comando `node` diretamente, sem `pnpm`, pois o container final roda como usuário não-root e não deve tentar reinstalar ou alterar `node_modules`. O container não executa migrations automaticamente no `CMD`, evitando que múltiplas réplicas tentem migrar simultaneamente.

Configure `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD` e `DATABASE_NAME` com os dados do PostgreSQL. No Coolify, use o host interno exibido em PostgreSQL → Access; `localhost` e `127.0.0.1` apontam para o próprio container da API.

For local development, the integration tests remain available separately:

```bash
pnpm run test:e2e
```

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project:

```bash
$ pnpm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/overview) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
