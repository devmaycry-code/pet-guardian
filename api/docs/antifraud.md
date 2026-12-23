# Antifraude

Estrutura inicial:

- Score de confianca por usuario, ONG e lar temporario.
- Verificacao de ONG e lar temporario.
- Denuncias rastreadas.
- Prestacao de contas em `transparency_records`.
- Bloqueio de arrecadacao por score baixo.
- Recalculo automatico do score.

## Score de confianca

De 0 a 100, para ONG e lar temporario:

`50 se verificado + metade do transparency_score - 20 por denuncia RESOLVED`

- So denuncia `RESOLVED` (procedente) conta. `OPEN`, `REVIEWING` e `DISMISSED` nao alteram o score.
- Denuncia de pet conta para a ONG do pet ou, sem ONG, para o lar temporario.
- O recalculo roda quando mudam a verificacao, o `transparency_score` ou o status de uma denuncia, e diariamente por `php artisan trust:recalculate`.
- Alteracoes feitas direto por SQL so entram no proximo recalculo.

## Verificacao e julgamento

ONG e lar nascem nao verificados. Um administrador verifica o perfil e julga as denuncias em `/admin`; toda decisao de denuncia exige justificativa. O primeiro administrador e criado com `php artisan admin:promote {email}`.

## Bloqueio

Doacoes e apoios exigem score minimo de 30 do responsavel. Abaixo disso a API responde 422. Pet sem responsavel tambem nao recebe.

Futuro: verificacao facial, deteccao de IA, videos obrigatorios, revisao manual e trilha de auditoria detalhada.
