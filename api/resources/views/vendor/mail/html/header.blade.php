@props(['url', 'mail' => null])
<tr>
<td align="center" class="header-spacing">
<table class="header" align="center" width="570" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="header-cell">
<a href="{{ $url }}" class="brand">
@if ($mail)
<img src="{{ $mail->embed(resource_path('images/mail/paw.png')) }}" class="brand-mark" width="40" height="40" alt="">
@endif
<span class="brand-name">{!! $slot !!}</span>
</a>
</td>
</tr>
</table>
</td>
</tr>
