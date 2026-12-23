<x-mail::message :mail="$message" preview="Responda a este e-mail para combinar a ajuda.">
# {{ $helper->name }} quer ajudar {{ $pet->name }}

<x-mail::panel>
{{ $offer->message }}
</x-mail::panel>

**Responda a este e-mail** para falar direto com {{ $helper->name }}.

Combine tudo em lugar público e não envie dinheiro por mensagem. Se alguém pedir, denuncie pelo site.

<x-mail::button :url="config('app.frontend_url').'/pets/'.$pet->slug">
Abrir a caderneta
</x-mail::button>

<x-slot:subcopy>
Quando não precisar mais de ajuda, encerre o pedido na página dos seus pets.
</x-slot:subcopy>
</x-mail::message>
