# Contratos API

Resposta de sucesso:

```json
{
  "title": "Success",
  "status": 200,
  "result": {}
}
```

Erro RFC7807:

```json
{
  "type": "about:blank",
  "title": "Validation Error",
  "status": 422,
  "detail": "The given data was invalid.",
  "errors": {}
}
```

Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`.

- `GET /api/auth/google` fornece `client_id` e `nonce` válido por 30 minutos para o Google Identity Services. Sem configuração, `result` é nulo.
- `POST /api/auth/google` recebe `credential` e, opcionalmente, `role` para um cadastro novo. Retorna a mesma sessão do login por senha. Se o e-mail confirmado já existir, o erro 422 com `errors.password` pede repetir a solicitação com a senha local para vincular a conta. O primeiro sucesso consome o nonce.

- `POST /api/auth/email/verify/{id}/{hash}?expires=&signature=`: confirma o e-mail com os valores do link enviado, valido por 24 horas. Nao exige login. Link vencido ou alterado responde 403.
- `POST /api/auth/email/resend`: envia outro link, no maximo 1 por minuto e 5 por hora.
- `POST /api/auth/email/change` (`email`, `current_password`): envia um link ao novo endereco. O e-mail so muda em `POST /api/auth/email/change/{id}/{hash}?address=&expires=&signature=`, sem login, em ate 24 horas. O link deixa de valer se a senha ou o e-mail mudar antes. O endereco antigo, se confirmado, recebe um aviso.
- `POST /api/auth/password/forgot` (`email`): responde sempre igual, exista ou nao a conta. No maximo 1 por minuto e 5 por hora para cada endereco.
- `POST /api/auth/password/reset` (`email`, `token`, `password`): link de uso unico, valido por 60 minutos; vencido ou usado responde 403. Encerra todas as sessoes e confirma o e-mail.
- `PATCH /api/auth/password` (`current_password`, `password`): encerra as outras sessoes e devolve um token novo.
- Senha atual errada responde 422. As trocas com senha atual aceitam 5 tentativas por minuto e 20 por hora.
- O token traz `session`, comparado com `users.session_version`; sessao encerrada responde 401, inclusive em `refresh`.
- E-mails sao guardados e comparados em minusculas.
- O usuario traz `email_verified`. Sem e-mail confirmado, criar ou editar pet, criar perfil de ONG ou lar, publicar novidade, pedir ou oferecer ajuda e denunciar respondem 403 ("Confirme seu e-mail para continuar.").

Runtime: `GET /api/runtime`.

- `payments_enabled`: vem de `PAYMENTS_ENABLED` (padrao `false`). Desligado, Needs, Transparency, Donations, Sponsorships e o webhook do Stripe respondem 404 e o pet nao traz `needs`.

Pets: `GET /api/pets`, `GET /api/pets/{slug}`, `POST /api/pets`, `PUT /api/pets/{slug}`, `DELETE /api/pets/{slug}`.

- `species`: `dog`, `cat`, `rabbit`, `bird`, `rodent`, `horse`, `reptile`, `fish`, `farm` ou `other`. Com `other`, `species_name` e obrigatorio.
- `wild: true` exige uma ONG verificada como responsavel (422 nos outros casos).
- Nomes podem se repetir: o servidor gera o `slug` a partir do nome e ele nunca muda. Um `slug` enviado e ignorado.
- Filtros da lista: `species`, `status`, `urgency_level` e `search` (nome, cidade ou animal).
- Conta `USER` cadastra o proprio pet: o servidor preenche o tutor, ignora `status`, `urgency_level` e `avatar` e aceita ate 10 cadastros por hora. A resposta traz `tutor` (`id` e primeiro nome).
- Pet de tutor nunca recebe dinheiro: necessidade com valor responde 403; doacao e apoio respondem 422. `supportable=1` lista so os que podem receber.
- `hidden: true` indica perfil tirado do ar. Para os demais usuarios ele responde 404.
- Com login: `followed=1` (pets que o usuario segue) e `managed=1` (pets da ONG ou do lar dele).
- `sort=urgency` traz primeiro os mais urgentes, sem adotados nem memorial. O padrao e `latest`.
- Paginas: `page` e `per_page` (1 a 50, padrao 12). A resposta traz `result.data` e `result.meta` (`current_page`, `last_page`, `total`).

Help: `POST /api/pets/{slug}/help`, `DELETE /api/pets/{slug}/help`, `POST /api/pets/{slug}/help/offers`.

- `type`: `FOOD`, `MEDICINE`, `TRANSPORT`, `FOSTER`, `LOST`, `VET` ou `OTHER`. So um pedido aberto por pet (422 no segundo).
- O pedido aberto aparece em `help_request` no pet. `GET /api/pets?help=1` filtra todos; `help=LOST` filtra um tipo.
- A oferta envia um e-mail a quem cuida do pet; a resposta vai para quem ofereceu. Uma oferta por pessoa em cada pedido e 20 por dia.

Timeline: `GET /api/pets/{slug}/timeline`, `POST /api/pets/{slug}/timeline`, `DELETE /api/timeline/{id}`, `GET /api/feed`, `POST /api/timeline/{id}/like`, `DELETE /api/timeline/{id}/like`.

- `donation_url` (opcional): vaquinha em um dos sites de `config/fundraisers.php`, com `https` e o endereco completo da campanha. A resposta traz `fundraiser` (`url`, `site`, `published_by`) ou `null`.
- So quem cuida do pet ou a equipe exclui uma novidade.
- Cada novidade traz `likes_count` e `comments_count`; com login, traz tambem `liked`.
- `GET /api/timeline/{id}/comments`: publico, 10 por pagina, dos mais novos para os mais antigos. Traz `author` (`name`, `caretaker`), `mine` e `can_delete`.
- `POST /api/timeline/{id}/comments` (`content`, ate 500 letras, sem links): exige e-mail confirmado, 5 por minuto e 60 por hora. Conta impedida responde 403.
- `DELETE /api/comments/{id}`: autor, quem cuida do pet ou a equipe.
- As novidades seguem a visibilidade do pet: fora do ar, respondem 404 para os demais.
- `GET /api/feed` exige login e traz, em paginas, as novidades dos pets seguidos com `pet` (`id`, `name`, `slug`).

Needs: `GET /api/pets/{slug}/needs`, `POST /api/pets/{slug}/needs`.

Transparency: `GET /api/transparency`, `GET /api/transparency/summary`, `GET /api/pets/{slug}/transparency`.

Organizations: `GET /api/organizations`, `GET /api/organizations/{slug}`.

Donations: `POST /api/donations`, `POST /api/donations/simulate`, `GET /api/donations/my`.

Sponsorships: `POST /api/sponsorships`, `POST /api/sponsorships/checkout`, `GET /api/sponsorships/my`, `PATCH /api/sponsorships/{id}/pause`, `PATCH /api/sponsorships/{id}/resume`, `PATCH /api/sponsorships/{id}/cancel`.

Conversations: `GET /api/conversations`, `GET /api/conversations/{id}`, `GET|POST /api/conversations/{id}/messages`, `POST /api/conversations/{id}/read`, `PUT|DELETE /api/conversations/{id}/block`.

- Cada oferta de ajuda e uma conversa; `POST /help/offers` devolve `conversation_id`, e `help_request.my_offer_id` leva quem ofereceu de volta a ela.
- So quem ofereceu e quem cuidava do pet naquele momento tem acesso; os demais, inclusive a equipe, recebem 404.
- Mensagens: 30 por pagina, das mais novas para as mais antigas. Com `after={id}`, vem as que chegaram depois, em ordem.
- Enviar (`content`, ate 1000 letras) exige e-mail confirmado: 20 por minuto e 200 por hora. Com `open: false`, responde 422.
- `read` recebe `last_id`, a ultima mensagem exibida, e devolve `unread` do sino.
- O bloqueio vale entre as duas pessoas, em todas as conversas e em novas ofertas; so quem bloqueou desfaz.

Notifications: `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/read`, `PATCH /api/notifications/preferences`.

- Tipos: `comment`, `discussion` (outra pessoa comentou onde o usuario comentou), `like`, `follow`, `pet_update`, `help_offer` e `message`. Os dois ultimos trazem `conversation_id`.
- Eventos do mesmo assunto ficam juntos ate a leitura: `actor_name` e quem agiu por ultimo e `actors_count`, o total de pessoas.
- `read` recebe `ids` (ate 100) e devolve `unread`.
- `preferences` recebe `muted`, a lista completa dos tipos desligados. Vale para os avisos novos e so para o sino.
- Avisos lidos ha mais de 90 dias sao apagados.

Push: `PUT /api/push-subscription`, `DELETE /api/push-subscription`.

- `PUT` recebe `endpoint` e `keys` (`p256dh`, `auth`), como o navegador devolve. So aceita os servicos do Google, Mozilla, Apple e Microsoft. O aparelho passa a ser da conta que chamou; ficam os 10 mais recentes.
- `DELETE` recebe `endpoint`.
- `GET /api/runtime` traz `push_public_key`, ou `null` sem as chaves `VAPID_*`; nesse caso o `PUT` responde 404.
- Envia `message`, `help_offer` e `comment` 15 segundos depois, se ainda nao lidos e com o tipo ligado.

Reports: `POST /api/reports`, `GET /api/reports/my`.

- `target_type: comment` aceita os motivos `offensive_comment`, `spam` e `money_request`, com `description` opcional e uma denuncia por pessoa. A denuncia guarda o texto e o autor.
- `target_type: conversation` segue os mesmos motivos, so para quem participa. Copia as ultimas 50 mensagens e aceita uma denuncia aberta por pessoa.
- `PATCH /api/admin/users/{id}/restriction` (`restricted`): impede ou libera comentarios, ofertas de ajuda e mensagens de uma conta. Contas de administrador nao podem ser impedidas (422).

Admin: `GET /api/admin/overview`, `GET /api/admin/users`.

- `overview` traz `pending` (`open_reports`, `reviewing_reports`, `organizations`, `temporary_homes`), `totals` (`users`, `pets`, `help_requests`, cada um com `total` e `recent`, dos ultimos 7 dias) e `open_help_requests`.
- `users` aceita `search` (nome ou e-mail), `role` e `restricted=1`, em paginas de 20. `pets_count` soma os pets proprios, da ONG e do lar.

Conta: `DELETE /api/auth/account`.

- Recebe `current_password` e apaga a conta, os pets que ela cuida, fotos, comentarios e conversas. Denuncias contra a conta ficam, com a copia do texto.
- Responde 403 para administradores e 409 com apoio mensal ativo.

Runtime: `GET /api/runtime`. `legal` traz `responsible` e `email`, mostrados nos termos e na politica de privacidade.

Apoio recorrente:

- `POST /api/donations/simulate`
- `POST /api/sponsorships/checkout`
- `POST /api/webhooks/stripe`
- `GET /api/sponsorships/my`
- `PATCH /api/sponsorships/{sponsorship}/pause`
- `PATCH /api/sponsorships/{sponsorship}/resume`
- `PATCH /api/sponsorships/{sponsorship}/cancel`

Swagger UI: `/docs/api`.

OpenAPI YAML: `/api/docs/openapi.yaml`.
