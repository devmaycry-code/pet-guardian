# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Security
- Webhook do Stripe recusa eventos com mais de 5 minutos e aceita a troca do segredo de assinatura.
- Doacao nao aceita mais identificador externo informado por quem a cria.
- Cadastro publico aceita apenas os papeis USER, ONG e TEMPORARY_HOME.
- Pet so pode ser vinculado a ONG ou lar temporario do proprio usuario.
- Necessidade nao aceita mais valor arrecadado nem status informados por quem a cria.
- Dependencias da API e do frontend atualizadas dentro das versoes principais atuais.

### Added
- Tela de cadastro de conta e formulario para criar o perfil de ONG ou lar temporario.
- Area administrativa para verificar responsaveis e julgar denuncias com justificativa.
- Comando `admin:promote {email}` para conceder o papel de administrador.
- Score de confianca calculado para ONG e lar temporario, com comando `trust:recalculate` diario e servico `scheduler` no Docker Compose.
- Bloqueio de doacoes e apoios para responsaveis com score abaixo de 30.
- Cartinhas automaticas para vacina, fim de tratamento, adocao e memorial.
- E-mails de boas-vindas, nova cartinha e denuncia recebida.
- Tipo da atualizacao no painel de publicacao da timeline.
- CI na raiz do repositorio para API e frontend.
- Simulacao local de doacoes com endpoint de runtime e banner explicito na interface.
- Rede social de pets com perfil institucional de ONG e perfil individual do pet.
- Carteira de vacinacao, linha do tempo e arvore genealogica no perfil do pet.
- Apoio recorrente por pet ou ONG, com valor mensal, pausa, retomada e cancelamento.
- Checkout recorrente real com Stripe, webhooks de confirmacao e falha, e conciliacao local.
- Runtime flag para simulacao local de doacoes e apoio recorrente.
- Endpoint de doacao simulada para ambiente local/dev.
- Pagina institucional de ONG com a lista de pets sob cuidado.
- Pagina de apoios recorrentes com historico de cobrancas e controle do apoio.
- Upload real de imagem de pet no dashboard com armazenamento publico e otimizacao em job.
- Runner de testes programatico no frontend para contornar o problema de resolucao do Vitest no Windows.

### Changed
- PostgreSQL do Docker Compose passou a usar a porta `5433` no host.
- Vitest atualizado para a versao 5.
- Frontend voltou a expor contratos de compatibilidade para login demo, fallback local e stores antigos usados por testes e telas legadas.
- Frontend passou a operar em modo API-first nos fluxos principais.
- Seed/local ficou como cache e fallback explicito.
- Apoio recorrente passou a usar Stripe Checkout como caminho principal quando o gateway esta configurado.
- Interface passou a mostrar banner quando a simulacao local de pagamentos esta ativa.
- Projeto Docker Compose foi padronizado para `pet-guardian`.
- Containers foram renomeados para `pet-guardian-*`.
- Redis do host foi movido de `6379` para `6380` para evitar conflito local.
- Documentacao do produto foi alinhada com a narrativa institucional e com a separacao entre pet e ONG.
- Backlog vivo foi centralizado em `BACKLOG.md` e os `done.md` passaram a apontar apenas para entregas concluidas.

### Fixed
- Cancelar, pausar e retomar um apoio agora age na assinatura do Stripe; se o Stripe falhar, nada muda no app.
- Apoio so fica ativo com pagamento confirmado. Sem Stripe configurado, so existe apoio simulado em ambiente local.
- Cada fatura paga gera uma unica doacao, com o valor realmente cobrado.
- Novo checkout nao abandona mais uma assinatura que continuaria cobrando.
- Conciliacao com o Stripe voltou a rodar (a cada hora) e cobre checkouts pendentes.
- ONGs, apoios e cobrancas voltaram a aparecer no site, que lia as listas da API no formato errado.
- Perfil publico do pet nao expoe mais campos internos do lar temporario.
- Painel do lar temporario nao abre mais a ONG que tem o mesmo ID.
- Build, lint e testes do frontend voltaram a passar.
- Imagem Docker da API inclui GD, exigido pela otimizacao de avatar.
- Tela de apoios mostra o motivo quando a API recusa o pedido.
- Fallback local de pets, apoios, denuncias e dashboard voltou a funcionar quando a API nao responde.
- Apoio recorrente agora aceita ONG sem depender de `pet_id` obrigatorio.
- Doacao avulsa passou a registrar os novos campos de destino sem quebrar o schema.
- Processamento mensal de apoio recorrente passou a usar a comparacao correta de enum/status.
- Frontend ajustado para consumir colecoes da API sem depender de fallback indevido quando a resposta vem vazia.
- Runner de testes do frontend passou a executar corretamente neste ambiente Windows/sandbox.

## Maintenance Rule

Quando o usuario pedir para commitar, atualize este `CHANGELOG.md` antes do commit.
