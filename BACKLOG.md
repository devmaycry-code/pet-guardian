# Backlog

Este documento lista os proximos passos reais do projeto. O que ja foi entregue deve ficar nos `done.md` e no `CHANGELOG.md`.

## Entregue recentemente

- Checkout recorrente real com Stripe para apoio em pet ou ONG.
- Webhooks de confirmacao, cobranca e falha de pagamento.

## Antes de usar dinheiro real (Stripe)

- Cancelar e pausar apoio precisam agir tambem no Stripe; hoje so mudam o banco local e o doador continua sendo cobrado.
- Apoio nao pode ficar ativo sem pagamento: falha no checkout e `POST /sponsorships` ativam o apoio sem cobranca.
- O primeiro pagamento gera duas doacoes (checkout e fatura).
- Webhook precisa recusar eventos com assinatura antiga.
- A conciliacao diaria nao roda: esta em `app/Console/Kernel.php`, que o Laravel 12 ignora. Mover para `routes/console.php`.

## Prioridade 1

- Criar tela administrativa para verificar ONG e lar temporario e para julgar denuncias. Hoje isso e feito direto no banco, e responsavel nao verificado nao recebe apoio.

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
