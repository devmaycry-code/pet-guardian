# PetGuardian API - Produto

PetGuardian e uma plataforma open source para conectar ONGs, lares temporarios, protetores e Pawdrinhos em torno do cuidado verificavel de animais em situacao de rua.

O backend deve sustentar perfis publicos de pets, apadrinhamento virtual, timeline, pedidos de ajuda, cartinhas, denuncias e memoriais.

O produto nao recebe nem repassa dinheiro. Quem precisa arrecadar publica uma novidade com o link de uma vaquinha externa. O codigo de doacoes, apoio mensal e transparencia continua no projeto, desligado por `PAYMENTS_ENABLED=false`.

Cada pessoa cuida do proprio acesso: confirma o e-mail, recupera a senha por link e troca e-mail e senha informando a senha atual. Trocar a senha encerra as outras sessoes. Tambem pode excluir a conta, com tudo o que e dela.

As novidades aceitam comentarios, sem links. Quem cuida do pet modera a propria caderneta, qualquer pessoa denuncia e a equipe pode impedir uma conta de comentar e conversar. As notificacoes ficam no site, e cada pessoa escolhe quais quer receber.

Uma oferta de ajuda abre uma conversa privada entre quem ofereceu e quem cuida do pet, sem mostrar o e-mail de ninguem. Os dois podem bloquear e denunciar. A equipe nao le conversas: recebe so a copia das ultimas 50 mensagens da que foi denunciada.

A equipe comeca pelo que esta pendente, ve os totais do site e encontra qualquer conta por nome ou e-mail. Contra uma conta, so pode impedir comentarios, ofertas de ajuda e mensagens.

Mensagens, ofertas de ajuda e comentarios nos proprios pets tambem podem aparecer no aparelho com o site fechado, se a pessoa ligar. O aviso diz quem escreveu e nunca mostra o texto. Sair da conta ou trocar a senha encerra os avisos daquela sessao.
