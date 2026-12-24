<x-mail::message :mail="$message" preview="Abra a conversa no PetGuardian para combinar a ajuda.">
# {{ $helper }} quer ajudar {{ $pet->name }}

<x-mail::panel>
{{ $text }}
</x-mail::panel>

Responda pela conversa no PetGuardian. Ninguém vê o seu e-mail.

Combine tudo em lugar público e não envie dinheiro por mensagem. Se alguém pedir, denuncie pelo site.

<x-mail::button :url="config('app.frontend_url').'/messages/'.$offer->id">
Abrir a conversa
</x-mail::button>

<x-slot:subcopy>
Quando não precisar mais de ajuda, encerre o pedido na página dos seus pets.
</x-slot:subcopy>
</x-mail::message>
