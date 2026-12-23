@props(['mail' => null, 'illustration' => null, 'preview' => null])
<x-mail::layout>
{{-- Header --}}
<x-slot:header>
<x-mail::header :url="config('app.frontend_url')" :mail="$mail">
{{ config('app.name') }}
</x-mail::header>
</x-slot:header>

{{-- Inbox preview text --}}
@isset($preview)
<x-slot:preview>{{ $preview }}</x-slot:preview>
@endisset

{{-- Illustration --}}
@if ($mail && $illustration)
<x-slot:hero>
<img src="{{ $mail->embed(resource_path("images/mail/{$illustration}.png")) }}" class="hero" width="570" alt="">
</x-slot:hero>
@endif

{{-- Body --}}
{!! $slot !!}

{{-- Subcopy --}}
@isset($subcopy)
<x-slot:subcopy>
<x-mail::subcopy>
{!! $subcopy !!}
</x-mail::subcopy>
</x-slot:subcopy>
@endisset

{{-- Footer --}}
<x-slot:footer>
<x-mail::footer>
**{{ config('app.name') }}**<br>
Cuidado de perto e contas abertas para animais resgatados.
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>
