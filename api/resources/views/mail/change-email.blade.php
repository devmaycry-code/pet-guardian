<x-mail::message :mail="$message" preview="Falta um passo para trocar o e-mail da conta.">
# Este é o seu novo e-mail?

Pediram para usar este endereço em uma conta do PetGuardian. Confirme para começar a entrar e receber os avisos por aqui.

<x-mail::button :url="$confirmUrl">
Usar este e-mail
</x-mail::button>

O link vale por 24 horas. Até você confirmar, a conta continua com o e-mail antigo.

<x-slot:subcopy>
Se você não pediu isso, ignore este e-mail. Nada vai mudar.
</x-slot:subcopy>
</x-mail::message>
