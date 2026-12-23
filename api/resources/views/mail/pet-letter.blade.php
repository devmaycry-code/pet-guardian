<x-mail::message>
# {{ $letter->title }}

{{ $letter->content }}

<x-mail::button :url="config('app.frontend_url').'/pets/'.$pet->slug">
Ver o perfil do pet
</x-mail::button>

Você recebeu esta mensagem porque segue este pet. Para parar de receber, deixe de segui-lo no perfil.

Equipe PetGuardian
</x-mail::message>
