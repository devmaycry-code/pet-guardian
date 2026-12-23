# PetGuardian Frontend

Frontend do PetGuardian, uma rede social de pets administrada por tutores, lares temporarios e ONGs, para acompanhar e ajudar pets cadastrados por responsaveis verificados.

Esta aplicacao usa a API Laravel para autenticacao e para os fluxos que precisam de persistencia real quando ha sessao ativa.

## Stack

- React
- TypeScript
- Vite
- React Router
- Tailwind CSS
- Zustand
- Axios configurado para a API Laravel
- ESLint
- Prettier

## Como Rodar

```bash
npm install
npm run dev
```

Scripts disponiveis:

```bash
npm run dev
npm run build
npm run lint
npm run format
```

## Rotas

Definidas em `src/routes/router.tsx`. Enderecos em ingles, textos de tela em portugues. Cada tela tem seu endereco e funciona com voltar, recarregar e link direto.

- `/`: home publica.
- `/pets`: lista de pets com busca e filtros.
- `/pets/:slug`: caderneta do pet.
- `/organizations/:slug`: pagina da ONG.
- `/transparency`: uso do dinheiro.
- `/login` e `/register`: entrar e criar conta.
- `/following`: novidades dos pets seguidos.
- `/supports`: apoios mensais e pagamentos.
- `/reports`: denuncias.
- `/responsible-profile`: criar o perfil da ONG ou do lar.
- `/ngo/dashboard`: painel da ONG ou do lar (exige esse papel).
- `/admin` e `/admin/reports`: analise da equipe (exige admin).
- Qualquer outro endereco: pagina nao encontrada.

## O Que Ja Funciona

- Catalogo publico API-first com fallback local explicito quando a API nao responde.
- Login demo com perfis pre-carregados e autenticacao real no backend.
- Controle de visibilidade por perfil.
- Seguir e deixar de seguir pets como em uma rede social.
- Feed com atualizacoes dos pets seguidos.
- Apadrinhamento com tentativa de persistencia na API e fallback local.
- Apoio recorrente com checkout Stripe, webhooks e historico de cobrancas.
- Simulacao local de doacoes com banner explicito e pagamento de teste bloqueado fora de local/dev.
- Dashboard de administracao para ONG, lar temporario ou tutor responsavel, com persistencia local e tentativa de sincronizacao com a API.
- Upload real de imagens de pet no dashboard, com envio multipart e otimizacao em segundo plano no backend.
- Persistencia local via `localStorage` para o estado base do app.

## Estrutura De Perfil

- Perfil do pet: mostra apenas os dados do pet, sua jornada, vacinas, arvore genealogica e relacoes publicas.
- Perfil da ONG: mostra a identidade da organizacao e os pets sob seus cuidados, funcionando como a vitrine institucional da rede.

## Fallback Explicitado

O seed/local continua existindo, mas agora como contingencia e cache do frontend:

- Home e catalogo publico: usam API como fonte principal e voltam ao seed se a API falhar.
- Perfil do pet: usa dados remotos do pet, carteira de vacinacao, timeline, arvore genealogica, cartinhas e transparencia quando disponiveis; caso contrario, usa o cache local.
- Transparencia publica: tenta a API e cai para o store local.
- Feed de pets seguidos: tenta montar as timelines a partir da API e usa o feed local se necessario.
- Auth demo: os perfis pre-carregados continuam no seed para simular selecao de perfil.
- Dashboard ONG, lar temporario e tutor responsavel: escreve na API quando possivel e ainda mantem o fallback local para operacao no MVP.
- Apoio recorrente: usa Stripe Checkout quando configurado e cai para fallback local quando o gateway nao estiver disponivel.
- Simulacao de doacoes: aparece apenas quando a flag de runtime esta ativa no ambiente local/dev.

## Perfis Mockados

- Pawdrinho: pode seguir pets, apadrinhar e denunciar.
- Gestor de ONG: pode acessar a area gestora da propria organizacao.
- Responsavel por lar temporario: pode acessar a area gestora do proprio lar.
- Visitante: pode navegar pela area publica e iniciar login demo.

## Estrutura

```txt
src/
  api/           cliente HTTP e conversao das respostas da API
  assets/        estilos e arquivos estaticos
  components/
    layout/      moldura das telas (menu, cabecalho, login)
    ui/          pecas reutilizaveis (cartoes, campos, avisos)
  context/       estado global (stores Zustand)
  data/          conteudo fixo (rotulos)
  hooks/         logica reutilizavel das telas
  pages/         uma tela por arquivo
  routes/        rotas e protecao por papel
  services/      operacoes do app (login, pets, apoios)
  test/          preparo e dados usados so nos testes
  types/         tipos do dominio
  utils/         funcoes puras
  app.tsx        inicializacao do app
```

O estado global usa so Zustand, em `context/`. Nao ha pasta `redux/`: seria uma segunda solucao para o mesmo problema.

## Services De Integracao

Cada service em `src/services/` cuida de um assunto: chama a API por `src/api/http.ts`, converte a resposta com `src/api/mappers.ts` e atualiza as stores de `src/context/`.

`http.ts` usa `VITE_API_BASE_URL` e, sem ela, `http://localhost:8080/api`.

## Documentacao SDD

A especificacao do frontend fica em `docs/`:

- `product.md`
- `personas.md`
- `requirements.md`
- `user-flows.md`
- `ui-guidelines.md`
- `domain-model.md`
- `tasks.md`
- `done.md`

## Limitacoes Atuais

- O seed ainda e necessario como fallback e cache para alguns fluxos.
- Alguns fluxos administrativos ainda usam fallback local.

## Proximos Passos

O backlog vivo do projeto fica em [../BACKLOG.md](../BACKLOG.md).

## Resumo De Entregas Recentes

- O frontend passou a usar a API como fonte principal nos fluxos publicos e autenticados.
- Existe pagina institucional de ONG separada do perfil do pet.
- O fluxo de apoio recorrente agora permite apoiar pet ou ONG, com pausa, retomada, cancelamento, Stripe Checkout e webhooks.
- Existe modo de simulacao local com doacoes de teste e aviso visual no app.
- O perfil do pet exibe carteira de vacinacao, linha do tempo, cartinhas e transparencia como blocos separados.
- O upload de imagem do pet funciona com envio multipart para a API.
- O runner de testes foi ajustado para executar corretamente neste ambiente Windows.
