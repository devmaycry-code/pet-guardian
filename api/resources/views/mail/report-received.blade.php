<x-mail::message>
# Recebemos sua denúncia

Sua denúncia foi registrada com o número **{{ $report->id }}** e vai passar por análise.

Você pode acompanhar o andamento na página de denúncias.

<x-mail::button :url="config('app.frontend_url').'/reports'">
Ver minhas denúncias
</x-mail::button>

Equipe PetGuardian
</x-mail::message>
