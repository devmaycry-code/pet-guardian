# PetGuardian

PetGuardian e uma plataforma open source para ajudar animais de rua, ONGs, protetores e lares temporarios por meio de acompanhamento publico, transparencia e apadrinhamento virtual.

O objetivo do sistema e permitir que uma pessoa acompanhe a jornada de um pet, siga atualizacoes como em uma rede social de cuidado e, quando quiser, ajude quem precisa.

**O PetGuardian nao trabalha com dinheiro.** Quem precisa arrecadar publica uma novidade com o link de uma vaquinha externa (Vakinha, Benfeitoria, Catarse, APOIA.se, Kickante ou VOAA; a lista fica em `api/config/fundraisers.php`). As partes de doacao, apoio mensal, Stripe e transparencia descritas abaixo continuam no codigo, mas ficam desligadas enquanto `PAYMENTS_ENABLED=false`, que e o padrao.

## Estrutura

O projeto esta organizado como monorepo:

- `frontend/`: aplicacao React, TypeScript, Vite, Tailwind e dados mockados do MVP.
- `api/`: API Laravel 12 com PostgreSQL, Redis, Horizon e JWT.
- `frontend/docs/`: documentacao SDD do frontend.
- `api/docs/`: documentacao SDD da API.

## Estado Atual

Frontend:

- Home publica.
- Listagem e perfil completo de pets.
- Timeline, necessidades, cartinhas, vacinas e transparencia por pet.
- Fluxo de seguir pets.
- Feed pessoal de pets seguidos.
- Login por e-mail e senha ou pelo Google.
- Dashboard com persistencia local e tentativa de sincronizacao com a API.
- Paginas publicas de transparencia e denuncias.
- Apoio recorrente por pet ou ONG com painel de controle, Stripe Checkout e historico.
- Simulacao local de doacoes com banner explicito e teste de pagamentos em ambiente seguro.
- Perfil institucional da ONG com lista dos pets sob cuidado.

API:

- Docker com nginx, PHP-FPM, PostgreSQL, Redis e Horizon.
- JWT com `tymon/jwt-auth` e rota de refresh.
- CRUD base de pets.
- Timeline, necessidades, doacoes, sponsorships, organizacoes, denuncias e transparencia.
- Apoio recorrente por pet ou ONG com Stripe Checkout, webhooks e conciliacao local.
- Simulacao local de doacoes com runtime flag e bloqueio fora de local/dev.
- Upload real de imagens de pet com armazenamento e otimização em segundo plano.
- Migrations, seeders e testes.
- Swagger UI inicial.

## Resumo De Implementacao

O detalhamento completo das entregas recentes esta em [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md).

Em termos práticos, o projeto hoje esta assim:

- Frontend e API funcionam em modo API-first nos fluxos principais.
- O seed/local ficou como fallback e cache.
- O apoio recorrente passou a suportar pet ou ONG.
- O apoio recorrente agora usa Stripe Checkout, webhooks e status de conciliacao.
- O modo de simulacao local ficou disponivel para doacoes de teste.
- O perfil da ONG mostra os pets sob sua responsabilidade.
- O Docker Compose foi padronizado com o projeto `pet-guardian`.

## Rodando O Frontend

```bash
cd frontend
npm install
npm run dev
```

O Vite abre a aplicacao em uma porta local como:

```text
http://localhost:5173
```

## Login com Google

Defina `GOOGLE_CLIENT_ID` em `api/.env` com o ID de um cliente OAuth do tipo Aplicativo da Web. No Google Cloud, inclua a origem exata do frontend em **Origens JavaScript autorizadas** (por exemplo, `http://localhost:5173`). Para uma instalação existente, rode `docker compose exec app php artisan migrate` na pasta `api`.

O frontend recebe o ID público da API. Sem esse valor, o botão fica oculto. O fluxo usa Google Identity Services e dispensa segredo de cliente. Em produção, use um cliente próprio do PetGuardian para isolar os aplicativos e exibir a marca correta.

Para vincular uma conta existente, confirme o e-mail e informe a senha do PetGuardian na primeira vez. Quem criou a conta pelo Google pode definir uma senha em **Esqueci minha senha**. A troca do e-mail local desvincula a conta Google.

## Rodando A API

```bash
cd api
docker compose up -d --build
docker run --rm -v "${PWD}:/var/www/html" -w /var/www/html petguardian-app composer install --prefer-dist --no-interaction --no-progress
docker compose up -d app horizon scheduler
docker compose exec app php artisan migrate:fresh --seed --force
docker compose exec app php artisan storage:link
```

API:

```text
http://localhost:8080
```

Swagger:

```text
http://localhost:8080/docs/api
```

Endpoint de smoke test:

```text
http://localhost:8080/api/pets
```

## E-mails

Por padrao (`MAIL_MAILER=log`) os e-mails ficam apenas no log. Para enviar pelo Resend, configure em `api/.env`:

```env
MAIL_MAILER=resend
RESEND_API_KEY=sua_chave
MAIL_FROM_ADDRESS=onboarding@resend.dev
MAIL_TEST_TO=seu-email-de-teste
```

- Fora de producao, todos os e-mails vao para `MAIL_TEST_TO`. Se estiver vazio, vao para `delivered@resend.dev`, o endereco de testes do Resend.
- Com `APP_ENV=production`, cada e-mail vai para o proprio usuario. Isso exige um dominio verificado no Resend em `MAIL_FROM_ADDRESS`.
- Depois de mudar o `.env`, rode `docker compose restart app horizon scheduler`.
- Depois de mudar um modelo de e-mail (`api/resources/views`), rode `docker compose exec app php artisan view:clear` e reinicie o `horizon`.

## Avisos no aparelho

Mostram mensagens, ofertas de ajuda e comentarios com o site fechado. Sem as chaves abaixo, o recurso fica desligado e some da tela.

1. Gere um par de chaves, uma vez por ambiente:

   ```bash
   docker compose exec app php -r 'require "vendor/autoload.php"; foreach (Minishlink\WebPush\VAPID::createVapidKeys() as $k => $v) echo $k === "publicKey" ? "VAPID_PUBLIC_KEY" : "VAPID_PRIVATE_KEY", "=", $v, PHP_EOL;'
   ```

2. Copie as duas linhas para `api/.env`. A privada nunca vai para o Git. Trocar as chaves obriga cada pessoa a abrir o site de novo para voltar a receber.
3. Rode `docker compose restart app horizon scheduler`. O envio e feito pelo `horizon`.
4. No site, ligue em **Minha conta > Avisar neste aparelho**.

- Em `localhost` funciona no computador. No celular, o site precisa estar publicado em HTTPS.
- No iPhone e no iPad (iOS 16.4 ou mais novo), so funciona com o site adicionado a tela de inicio.
- O aviso sai 15 segundos depois, se ainda nao foi lido.

## Publicar

O passo a passo de producao esta em [docs/deploy.md](docs/deploy.md), e os arquivos, em `deploy/`.

## Containers

- `pet-guardian-server`: nginx.
- `pet-guardian-api`: Laravel/PHP-FPM.
- `pet-guardian-worker`: Horizon.
- `pet-guardian-scheduler`: tarefas agendadas.
- `pet-guardian-database`: PostgreSQL. No host, usa a porta `5433` para nao conflitar com outros projetos.
- `pet-guardian-cache`: Redis.

## Validacao

Frontend:

```bash
cd frontend
npm run build
npm run lint
```

API:

```bash
cd api
docker compose exec app php artisan test
docker compose exec app composer audit --format=plain
docker compose exec app vendor/bin/pint --test
```

## Conceitos Principais

- `Seguir pet`: acompanhar a jornada do animal sem necessariamente apadrinhar.
- `Pawdrinho`: quem acompanha e ajuda os pets, sem ligacao com dinheiro.
- `Vaquinha`: link externo publicado por quem cuida do pet; o PetGuardian nao recebe nem confere o valor.
- `E-mail confirmado`: necessario para publicar, pedir ou oferecer ajuda e denunciar.
- `Comentario`: conversa em uma novidade, em lista simples e sem links. Quem cuida do pet e a equipe podem excluir.
- `Conversa`: mensagens privadas entre quem ofereceu ajuda e quem cuida do pet. So os dois leem; a equipe recebe uma copia se houver denuncia.
- `Notificacao`: aviso no sino do site, agrupado ate ser lido. Atualiza a cada minuto com o site aberto.
- `Aviso no aparelho`: o que pede resposta aparece na tela mesmo com o site fechado, uma vez por assunto ate ser lido.
- `Privacidade` (`/privacy`) e `Termos` (`/terms`): o responsavel e o contato vem de `LEGAL_RESPONSIBLE` e `LEGAL_EMAIL`, em `api/.env`.
- `Minha conta` (`/account`): troca de e-mail e de senha e escolha das notificacoes. Quem esqueceu a senha usa `/forgot-password`.
- `ONG ou lar temporario`: responsavel por cadastrar pets, necessidades e atualizacoes.
- `Transparencia` (desligada): registros publicos de uso de recursos, necessidades e sinais de verificacao.
- `Denuncia`: canal para sinalizar suspeita de fraude, abuso ou informacao inconsistente.

## Documentacao

Raiz:

- `CHANGELOG.md`
- `IMPLEMENTATION_SUMMARY.md`
- `BACKLOG.md`

Frontend SDD:

- `frontend/docs/product.md`
- `frontend/docs/personas.md`
- `frontend/docs/requirements.md`
- `frontend/docs/user-flows.md`
- `frontend/docs/ui-guidelines.md`
- `frontend/docs/domain-model.md`
- `frontend/docs/tasks.md`
- `frontend/docs/done.md`

API SDD:

- `api/docs/product.md`
- `api/docs/architecture.md`
- `api/docs/requirements.md`
- `api/docs/domain-model.md`
- `api/docs/api-contracts.md`
- `api/docs/antifraud.md`
- `api/docs/security.md`
- `api/docs/tasks.md`
- `api/docs/done.md`
- `api/docs/openapi.yaml`

## Changelog E Regra De Commit

- O changelog formal deste repositorio fica em [CHANGELOG.md](CHANGELOG.md).
- Quando o usuario pedir para commitar, atualize o `CHANGELOG.md` antes de fazer o commit.
