<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class ResetPasswordMail extends Mailable
{
    use Queueable;

    public function __construct(private readonly string $email, private readonly string $token) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Crie uma nova senha no PetGuardian');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.reset-password', with: [
            'resetUrl' => config('app.frontend_url').'/reset-password?'.http_build_query(['email' => $this->email, 'token' => $this->token]),
        ]);
    }
}
