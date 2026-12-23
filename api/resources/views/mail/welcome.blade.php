<x-mail::message :mail="$message" illustration="welcome" preview="Sua conta está pronta. Veja por onde começar.">
# Oi, {{ $greeting }}! Sua conta está pronta.

@if ($managesPets)
Obrigado por cuidar de quem mais precisa. Faltam três passos para seus pets receberem apoio:

1. **Complete seu perfil.** Conte quem você é e onde atua.
2. **Cadastre os pets.** Cada um ganha uma caderneta com fotos, necessidades e jornada.
3. **Aguarde a verificação.** Nossa equipe confere seu perfil. Depois disso, você já pode receber apoio.

<x-mail::button :url="config('app.frontend_url').'/responsible-profile'">
Completar meu perfil
</x-mail::button>
@else
Aqui todo animal tem uma história para contar: o seu e os que ainda procuram um lar.

1. **Crie o perfil do seu pet.** Publique as novidades dele e, se precisar, peça ajuda.
2. **Siga outros pets.** Quando houver vacina, fim de tratamento ou adoção, a cartinha chega no seu e-mail.
3. **Ajude como puder.** Ofereça ração, transporte ou um lar temporário, ou apoie uma ONG verificada.

<x-mail::button :url="config('app.frontend_url').'/my-pets'">
Criar o perfil do meu pet
</x-mail::button>
@endif

<x-slot:subcopy>
Se você não criou esta conta, ignore este e-mail.
</x-slot:subcopy>
</x-mail::message>
