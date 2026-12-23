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
Aqui você acompanha de perto a história de animais resgatados, do primeiro cuidado até o novo lar.

1. **Siga um pet.** Quando houver vacina, fim de tratamento ou adoção, a cartinha dele chega no seu e-mail.
2. **Leia a caderneta.** Nela estão as vacinas, as necessidades e cada passo da jornada.
3. **Veja como o dinheiro foi usado.** As contas ficam abertas para todo mundo.

<x-mail::button :url="config('app.frontend_url').'/pets'">
Conhecer os pets
</x-mail::button>
@endif

<x-slot:subcopy>
Se você não criou esta conta, ignore este e-mail.
</x-slot:subcopy>
</x-mail::message>
