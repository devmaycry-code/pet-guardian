# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Security
- O seed com contas de teste se recusa a rodar em producao.
- A oferta de ajuda nao mostra mais o e-mail de quem ofereceu.
- Trocar ou redefinir a senha encerra as sessoes abertas em outros aparelhos.
- E-mails na fila ficam criptografados, porque alguns levam links que dao acesso a conta.
- Webhook do Stripe recusa eventos com mais de 5 minutos e aceita a troca do segredo de assinatura.
- Doacao nao aceita mais identificador externo informado por quem a cria.
- Cadastro publico aceita apenas os papeis USER, ONG e TEMPORARY_HOME.
- Pet so pode ser vinculado a ONG ou lar temporario do proprio usuario.
- Necessidade nao aceita mais valor arrecadado nem status informados por quem a cria.
- Dependencias da API e do frontend atualizadas dentro das versoes principais atuais.

### Added
- Exclusao da propria conta em `/account`, com os pets, fotos e conversas dela.
- Politica de privacidade (`/privacy`) e termos de uso (`/terms`).
- Publicacao em servidor proprio (`deploy/` e `docs/deploy.md`): HTTPS, copia de seguranca diaria e botao no GitHub que volta a versao anterior se o site nao responder.
- Pagina inicial da equipe em `/admin`, com pendencias e totais do site. A verificacao de responsaveis passou para `/admin/responsibles`.
- Busca de contas para a equipe (`/admin/users`), que pode impedir ou liberar comentarios e conversas sem depender de uma denuncia. Contas de administrador nao podem ser impedidas.
- Aviso no aparelho com o site fechado (web push) para mensagens, ofertas de ajuda e comentarios nos proprios pets. Diz quem escreveu, nunca o texto, e cada pessoa liga em Minha conta ou na conversa. Precisa de chaves proprias (`VAPID_*`).
- O site pode ser adicionado a tela de inicio do celular.
- Conversa privada entre quem oferece ajuda e quem cuida do pet (`/messages`), com bloqueio e denuncia. A equipe so ve a copia da conversa denunciada.
- Aviso de mensagem nova no sino, que cada pessoa pode desligar.
- Comentarios nas novidades, na caderneta e no feed. Links sao recusados; autor, quem cuida do pet e a equipe podem excluir.
- Denuncia de comentario com copia do texto, e bloqueio por conta na analise da equipe, que vale para comentarios, ofertas de ajuda e conversas.
- Sino de notificacoes e pagina `/notifications`: comentarios, curtidas, seguidores, novidades dos pets seguidos e ofertas de ajuda. Cada pessoa escolhe o que receber em Minha conta.
- Recuperacao de senha por e-mail (`/forgot-password` e `/reset-password`).
- Pagina `/account` (Minha conta) para trocar o e-mail e a senha. O e-mail so muda depois de confirmado no novo endereco.
- Novidades podem levar a uma vaquinha externa em sites conhecidos, com aviso de que o PetGuardian nao recebe nem confere o dinheiro.
- Quem cuida do pet e a equipe podem excluir novidades (`DELETE /api/timeline/{id}`).
- Confirmacao de e-mail: sem ela, a conta entra, ve, segue e curte, mas nao publica nem contata. Contas ja existentes foram marcadas como confirmadas.
- Pagina `/organizations` com a lista de ONGs.
- Tutores comuns criam, editam e excluem o perfil do proprio pet, sem receber dinheiro.
- Pedidos de ajuda sem dinheiro (racao, transporte, pet perdido e outros), com filtro na lista e oferta por conversa privada.
- Edicao de pets tambem para ONG e lar temporario.
- A equipe pode tirar um perfil de pet do ar e devolve-lo; novo motivo de denuncia "Pediu dinheiro".
- Pets podem ter o mesmo nome: o endereco do perfil passa a ser gerado pelo servidor e nao muda.
- Lista de pets, feed e pets seguidos em paginas, com botao para ver mais.
- Endpoints `GET /api/feed` e `GET /api/transparency/summary`; filtros `followed`, `managed` e `sort=urgency` em `GET /api/pets`.
- Busca de pet nos formularios de apoio e denuncia.
- Cadastro, filtro e desenhos para qualquer animal, com nome livre quando ele nao esta na lista.
- Animais silvestres so podem ser cadastrados por ONG verificada.
- Curtidas nas novidades dos pets, na caderneta e no feed.
- Busca de pets por nome, cidade ou animal, sem diferenciar maiusculas.
- E-mails com a identidade do PetGuardian: marca, ilustracoes e primeiros passos conforme o tipo de conta.
- Envio de e-mails pelo Resend; fora de producao, todos vao para o endereco de teste em `MAIL_TEST_TO`.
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
- O PetGuardian deixou de trabalhar com dinheiro: doacoes, apoio mensal, arrecadacao e transparencia ficam desligados por `PAYMENTS_ENABLED=false` (padrao). O codigo e os dados foram mantidos.
- As boas-vindas passam a ser enviadas depois da confirmacao do e-mail.
- Enderecos do site em ingles: `/register`, `/supports` e `/responsible-profile`. Quem ja tem `.env` deve trocar `/apoios` por `/supports` nas duas URLs `STRIPE_CHECKOUT_*`.
- Respostas da API, validacoes, e-mails e dados de exemplo em portugues, com acentos. Quem ja tem `.env` deve usar `APP_LOCALE=pt_BR`.
- Frontend reorganizado em `api`, `assets`, `components/layout`, `components/ui`, `context`, `data`, `hooks`, `pages`, `routes`, `services` e `utils`.
- Denuncias do admin ganharam endereco proprio (`/admin/reports`) e enderecos inexistentes mostram uma pagina com saida.
- Novo visual em todas as telas, baseado na caderneta do pet, com navegacao inferior no celular e textos revisados.
- Painel da ONG mostra uma tarefa por vez e o cadastro de pet pede sexo, idade e porte.
- Entrar ou criar conta devolve a pessoa para a pagina onde ela estava.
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
- Fotos entre 1 e 5 MB deixam de ser recusadas pelo servidor web e pelo PHP.
- Excluir um pet apaga tambem as fotos dele do servidor.
- Novidades de um pet fora do ar ainda aceitavam curtidas pela API.
- Botao dos e-mails aparecia em dois tons no modo escuro do Gmail no celular.
- Renovar a sessao respondia erro 500, e a pessoa era deslogada quando o token vencia. Buscas simultaneas, outra aba ou falta de conexao tambem nao derrubam mais a sessao.
- O mesmo e-mail escrito com maiusculas criava outra conta e nao entrava na original.
- Pet excluido ou tirado do ar nao reaparece mais pela copia guardada no navegador.
- Excluir um pet respondia erro 500.
- Porte dos pets de exemplo aparece certo (antes todos apareciam como medio).
- Erros 403, 404, 405 e 429 da API seguem o mesmo formato dos demais e nao expoem nomes internos.
- Selo de verificacao do pet e da ONG mostra a decisao da equipe, e nao uma faixa de pontuacao.
- Pet sem foto mostra um desenho em vez da foto de outros animais.
- Formularios do painel e de denuncia mostram erro quando o envio falha.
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
