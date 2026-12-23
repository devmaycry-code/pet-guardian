<x-mail::message :mail="$message" preview="Falta um passo para publicar e pedir ajuda.">
# Oi, {{ $greeting }}! Confirme seu e-mail.

Com o e-mail confirmado, você já pode cadastrar pets, publicar novidades e pedir ou oferecer ajuda.

<x-mail::button :url="$confirmUrl">
Confirmar meu e-mail
</x-mail::button>

O link vale por 24 horas. Se vencer, entre no site e peça outro.

<x-slot:subcopy>
Se você não criou esta conta, ignore este e-mail.
</x-slot:subcopy>
</x-mail::message>
