# Backlog

Este documento lista os proximos passos reais do projeto. O que ja foi entregue deve ficar nos `done.md` e no `CHANGELOG.md`.

## Entregue recentemente

- Checkout recorrente real com Stripe para apoio em pet ou ONG.
- Webhooks de confirmacao, cobranca e falha de pagamento.

## Antes de usar dinheiro real (Stripe)

- Testar o fluxo completo em uma sandbox do Stripe com `stripe listen`. Ate agora ele so foi validado com respostas simuladas.
- Tratar reembolso, contestacao e alerta de fraude (`charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`).
- Definir o repasse as ONGs e lares: hoje todo o dinheiro cairia na conta da plataforma.
- Avaliar com contador a tributacao das doacoes e se o Stripe Tax se aplica.

## Rede social

- Permitir que tutores comuns criem o perfil do proprio animal, sem receber doacoes nem apoio.
- Gerar endereco unico para pets com o mesmo nome. Hoje um segundo "Thor" e recusado.
- Paginar a lista de pets, que mostra apenas os 12 mais recentes.
- Comentarios nas novidades, com denuncia e moderacao.

## Prioridade 1

- Criar painel de meus apoios com eventos financeiros mais ricos e status de conciliacao.
- Expor historico financeiro consolidado por apoio, necessidade e campanha.

## Prioridade 2

- Refinar os fluxos administrativos de ONG e lar temporario.
- Reduzir a dependencia do seed/local nos fluxos que ainda operam como fallback.
- Estruturar prestacao de contas mais detalhada por apoio, necessidade e campanha.

## Prioridade 3

- Revisar rotas e textos de interface que ainda falem em fallback ou demo quando o fluxo ja estiver consolidado.
- Expandir a documentacao de operacao para diferenciar claramente cache local, demo e dados reais.
- Preparar evolucao do memorial, historico de apoio e trilhas de auditoria.
