<?php

namespace App\Mail;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\SignedSiteLink;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Str;

class ConfirmEmailMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public User $user) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Confirme seu e-mail no PetGuardian');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.confirm-email', with: [
            'greeting' => $this->user->role === UserRole::ONG ? $this->user->name : Str::before($this->user->name, ' '),
            'confirmUrl' => SignedSiteLink::to('/verify-email', 'email.verify', ['id' => $this->user->id, 'hash' => sha1($this->user->email)]),
        ]);
    }
}
