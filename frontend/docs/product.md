# Product Vision

PetGuardian e uma rede social de pets administrada por tutores, lares temporarios e ONGs, com foco em cuidado continuo, prestacao de contas, vinculo afetivo e acompanhamento da jornada de cada pet.

## Valor principal

- Permitir que qualquer pessoa acompanhe, siga e apoie um pet sem precisar adotar.
- Permitir que a jornada comece com acompanhamento leve, antes do apadrinhamento.
- Tornar a experiencia semelhante a uma rede social, com perfil, feed, carteira de vacinacao, linha do tempo, necessidades, transparencia e relacoes familiares do pet.
- Oferecer perfil institucional publico da ONG com a vitrine dos pets que ela cuida.
- Reduzir desconfianca com sinais visuais de verificacao, historico, administradores identificados e denuncias.

- Nao trabalhar com dinheiro: vaquinhas ficam em sites externos conhecidos, ligadas a uma novidade do pet. As telas de apoio e transparencia so aparecem se a API estiver com `PAYMENTS_ENABLED=true`.
- Dar a cada pessoa o controle do proprio acesso: recuperar a senha por e-mail e trocar e-mail e senha em Minha conta, ou excluir a conta de vez.
- Explicar em linguagem simples quais dados sao guardados (`/privacy`) e o que e permitido (`/terms`).
- Trazer as pessoas de volta: comentarios nas novidades e sino com o que aconteceu com os pets delas.
- Combinar a ajuda dentro do site, em conversa privada, sem expor contato nem envolver dinheiro.
- Avisar no aparelho so o que pede resposta, e so depois que a pessoa escolher.
- Mostrar primeiro a equipe o que espera por ela (`/admin`).

## Objetivo do MVP frontend

- Validar a experiencia publica do produto com API Laravel e fallback local explicito.
- Demonstrar o ciclo central de uma rede social de pets: descobrir pet, seguir, entender a carteira de vacinacao, acompanhar a linha do tempo, explorar a arvore genealogica, entender a necessidade, apadrinhar e acompanhar atualizacoes.
- Mostrar a ONG como uma entidade publica com identidade propria e lista dos pets sob seus cuidados.
- Dar visibilidade a operacao basica dos administradores do pet em um dashboard com persistencia local e tentativa de sincronizacao com a API.
