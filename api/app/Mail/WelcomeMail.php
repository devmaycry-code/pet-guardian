<?php

namespace App\Mail;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Str;

class WelcomeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public User $user) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Boas-vindas ao PetGuardian');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.welcome', with: [
            'greeting' => $this->user->role === UserRole::ONG ? $this->user->name : Str::before($this->user->name, ' '),
            'managesPets' => in_array($this->user->role, [UserRole::ONG, UserRole::TEMPORARY_HOME], true),
        ]);
    }
}
