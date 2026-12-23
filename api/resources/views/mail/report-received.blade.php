<x-mail::message :mail="$message" preview="Nossa equipe vai analisar o que você contou.">
# Recebemos sua denúncia

Obrigado por avisar. Nossa equipe vai analisar o que você contou.

<x-mail::table>
| Número da denúncia | Situação |
| :--- | :--- |
| {{ $report->id }} | Recebida |
</x-mail::table>

Você pode acompanhar o andamento na página de denúncias.

<x-mail::button :url="config('app.frontend_url').'/reports'">
Ver minhas denúncias
</x-mail::button>
</x-mail::message>
