<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Warns the current address, so that its owner can stop a change somebody else asked for. */
class EmailChangeRequestedMail extends Mailable
{
    use Queueable;

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Pediram para trocar o e-mail da sua conta');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.email-change-requested');
    }
}
