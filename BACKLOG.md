# Backlog

Este documento lista os proximos passos reais do projeto. O que ja foi entregue deve ficar nos `done.md` e no `CHANGELOG.md`.

## Entregue recentemente

- Checkout recorrente real com Stripe para apoio em pet ou ONG.
- Webhooks de confirmacao, cobranca e falha de pagamento.

## Pagamentos (desligados)

O PetGuardian nao trabalha com dinheiro; as vaquinhas ficam em sites externos. Os itens abaixo so valem se `PAYMENTS_ENABLED` voltar a ser usado.

- Testar o fluxo completo em uma sandbox do Stripe com `stripe listen`. Ate agora ele so foi validado com respostas simuladas.
- Tratar reembolso, contestacao e alerta de fraude (`charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`).
- Definir o repasse as ONGs e lares: hoje todo o dinheiro cairia na conta da plataforma.
- Avaliar com contador a tributacao das doacoes e se o Stripe Tax se aplica.
- Painel de apoios com historico financeiro e prestacao de contas por necessidade e campanha.

## Rede social

- Chat privado entre quem oferece ajuda e quem cuida do pet, ligado ao sino.
- Aviso na tela do celular com o site fechado (web push).

## Prioridade 1

- Refinar os fluxos administrativos de ONG e lar temporario.
- Reduzir a dependencia do seed/local nos fluxos que ainda operam como fallback.

## Prioridade 2

- Revisar rotas e textos de interface que ainda falem em fallback ou demo quando o fluxo ja estiver consolidado.
- Expandir a documentacao de operacao para diferenciar claramente cache local, demo e dados reais.
- Preparar evolucao do memorial, historico de apoio e trilhas de auditoria.
