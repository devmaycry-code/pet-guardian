<?php

namespace Tests\Feature;

use App\Jobs\SendPetGuardianEmailJob;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MailRecipientTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{string, string, string}> */
    public static function recipients(): array
    {
        return [
            'test inbox outside production' => ['local', 'inbox@example.com', 'inbox@example.com'],
            'safe address when no inbox is set' => ['staging', '', 'delivered@resend.dev'],
            'real user in production' => ['production', 'inbox@example.com', 'tutor@example.com'],
        ];
    }

    #[DataProvider('recipients')]
    public function test_recipient_depends_on_environment(string $environment, string $testInbox, string $expected): void
    {
        $user = User::factory()->create(['email' => 'tutor@example.com']);

        $server = $_SERVER;
        $_SERVER['APP_ENV'] = $environment;
        $_SERVER['MAIL_TEST_TO'] = $testInbox;

        try {
            config(['mail.to' => (require config_path('mail.php'))['to']]);
        } finally {
            $_SERVER = $server;
        }

        Mail::purge('array');
        (new SendPetGuardianEmailJob($user->id, new WelcomeMail($user)))->handle();

        $messages = Mail::mailer('array')->getSymfonyTransport()->messages();

        $this->assertCount(1, $messages);
        $this->assertSame([$expected], array_map(
            fn ($address): string => $address->getAddress(),
            $messages[0]->getEnvelope()->getRecipients(),
        ));
    }
}
