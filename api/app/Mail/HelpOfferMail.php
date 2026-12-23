<?php

namespace App\Mail;

use App\Models\HelpOffer;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class HelpOfferMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public HelpOffer $offer) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            replyTo: [new Address($this->offer->user->email, $this->offer->user->name)],
            subject: 'Alguém quer ajudar seu pet',
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.help-offer', with: [
            'pet' => $this->offer->helpRequest->pet,
            'helper' => $this->offer->user,
        ]);
    }
}
