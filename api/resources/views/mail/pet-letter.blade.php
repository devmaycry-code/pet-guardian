<x-mail::message :mail="$message" :illustration="$pet->species === 'cat' ? 'cat' : 'dog'" :preview="'Chegou uma cartinha de '.$pet->name.'.'">
<x-mail::panel>
# {{ $letter->title }}

{{ $letter->content }}
</x-mail::panel>

<x-mail::button :url="config('app.frontend_url').'/pets/'.$pet->slug">
Abrir a caderneta
</x-mail::button>

<x-slot:subcopy>
Você recebeu esta cartinha porque segue este pet. Para parar de receber, deixe de segui-lo no perfil.
</x-slot:subcopy>
</x-mail::message>
