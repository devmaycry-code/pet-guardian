# UI Guidelines

## Ideia central: a caderneta do pet

- Cada pet tem uma ficha pautada: foto, dados, quem cuida e selo de verificacao.
- A jornada e uma trilha, o uso do dinheiro e um extrato e as cartinhas sao papel pautado.
- Acolhedora e transparente, sem linguagem de fintech nem pressao emocional.

## Cores (tokens em `src/assets/styles.css`)

- `act` (laranja): so em acoes principais e urgencia.
- `care` (verde): cuidado, progresso e selecao.
- `trust` (azul): verificacao e avisos informativos.
- `sun` (amarelo): destaque sobre o verde escuro.
- `paper`, `card`, `ink`, `muted`, `line`: fundo, cartoes, texto e linhas.

## Tipografia

- Gabarito nos titulos e valores, Figtree no texto e Kalam apenas nas cartinhas.

## Componentes

- Use as classes `page`, `panel`, `btn`, `field`, `chip` e `link` antes de criar estilos novos.
- Cartao so quando o item e um objeto. Listas usam linhas divisorias.
- Todo formulario tem rotulo visivel, estado de envio, erro e confirmacao.

## Confianca

- O selo mostra a verificacao de quem cuida, feita pela equipe. Nunca derive o selo da pontuacao.
- Pet sem foto recebe um desenho, nunca a foto de outro animal.
- Nao exiba dado que a API nao fornece.

## Celular

- Navegacao em barra inferior, com ate quatro itens.
- Areas de toque com pelo menos 44 px.
- Acao principal antes dos detalhes.

## Texto

- Portugues com acentos, frases curtas e nomes que a pessoa reconhece. Sem termos tecnicos.
