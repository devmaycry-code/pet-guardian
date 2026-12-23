<?php

namespace App\Mail;

use App\Models\Pet;
use App\Models\PetLetter;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PetLetterMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Pet $pet, public PetLetter $letter) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Nova cartinha de um pet que você acompanha');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.pet-letter');
    }
}
