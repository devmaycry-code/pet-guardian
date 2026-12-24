<x-mail::message :mail="$message" preview="O link vale por 60 minutos.">
# Vamos criar uma nova senha

Recebemos um pedido para trocar a senha da sua conta. Toque no botão e escolha outra.

<x-mail::button :url="$resetUrl">
Criar nova senha
</x-mail::button>

O link vale por 60 minutos e só funciona uma vez. Depois da troca, você precisará entrar de novo em todos os aparelhos.

<x-slot:subcopy>
Se você não pediu isso, ignore este e-mail. Sua senha continua a mesma.
</x-slot:subcopy>
</x-mail::message>
