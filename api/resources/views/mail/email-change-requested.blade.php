<x-mail::message :mail="$message" preview="Se não foi você, crie uma nova senha agora.">
# Pediram para trocar o e-mail da sua conta

O pedido foi feito com a sua senha. **Se foi você**, abra o link que enviamos ao novo endereço. Não precisa fazer nada aqui.

**Se não foi você**, alguém sabe a sua senha. Crie outra agora: isso cancela a troca e tira essa pessoa da conta.

<x-mail::button :url="config('app.frontend_url').'/forgot-password'">
Criar nova senha
</x-mail::button>
</x-mail::message>
