<x-mail::message>
# Recebemos sua denuncia

Sua denuncia foi registrada com o numero **{{ $report->id }}** e vai passar por analise.

Voce pode acompanhar o andamento na pagina de denuncias.

<x-mail::button :url="config('app.frontend_url').'/reports'">
Ver minhas denuncias
</x-mail::button>

Equipe PetGuardian
</x-mail::message>
