<?php

namespace App\Mail;

use App\Models\User;
use App\Support\SignedSiteLink;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class ChangeEmailMail extends Mailable
{
    use Queueable;

    private readonly string $confirmUrl;

    /** The link is built here, not when the queue sends it: a password reset in between must cancel it. */
    public function __construct(User $user, string $email)
    {
        $this->confirmUrl = SignedSiteLink::to('/verify-email', 'email.change', [
            'id' => $user->id,
            'hash' => $user->emailChangeHash(),
            // Hexadecimal keeps the signed value the same through browsers and proxies.
            'address' => bin2hex($email),
        ]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Confirme seu novo e-mail no PetGuardian');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.change-email', with: ['confirmUrl' => $this->confirmUrl]);
    }
}
