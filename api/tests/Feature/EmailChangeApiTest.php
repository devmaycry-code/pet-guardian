<?php

namespace Tests\Feature;

use App\Jobs\SendPetGuardianEmailJob;
use App\Mail\ChangeEmailMail;
use App\Mail\EmailChangeRequestedMail;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class EmailChangeApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
    }

    public function test_address_changes_only_when_the_link_is_opened(): void
    {
        $user = User::factory()->create(['email' => 'antigo@example.com']);
        $link = $this->requestLink($user, 'Novo+pets@example.com');

        $this->assertSame('antigo@example.com', $user->refresh()->email);
        Mail::assertSent(ChangeEmailMail::class, fn ($mail) => $mail->hasTo('novo+pets@example.com') && ! $mail->hasTo('antigo@example.com'));
        Mail::assertSent(EmailChangeRequestedMail::class, fn ($mail) => $mail->hasTo('antigo@example.com') && ! $mail->hasTo('novo+pets@example.com'));

        $reset = Password::createToken($user);
        auth('api')->forgetUser();
        $this->postJson($link)->assertOk()->assertJsonPath('title', 'E-mail alterado');
        $this->postJson($link)->assertOk();

        $this->assertSame('novo+pets@example.com', $user->refresh()->email);
        $this->assertTrue($user->hasVerifiedEmail());
        $this->assertFalse(Password::tokenExists($user, $reset));
        Mail::assertNotSent(WelcomeMail::class);
        $this->postJson('/api/auth/login', ['email' => 'novo+pets@example.com', 'password' => 'password'])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'antigo@example.com', 'password' => 'password'])->assertUnprocessable();
    }

    public function test_account_with_a_mistyped_address_is_fixed_without_writing_to_it(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'errado@example.com']);
        $link = $this->requestLink($user, 'certo@example.com');
        $this->postJson($link)->assertOk();
        $this->postJson($link)->assertOk();

        $this->assertTrue($user->refresh()->hasVerifiedEmail());
        Mail::assertNotSent(EmailChangeRequestedMail::class);
        Mail::assertSent(WelcomeMail::class, 1);
        Mail::assertSent(WelcomeMail::class, 'certo@example.com');
        Mail::assertNotSent(WelcomeMail::class, fn ($mail) => $mail->hasTo('errado@example.com'));
    }

    public function test_changed_expired_or_cancelled_links_are_refused(): void
    {
        $user = User::factory()->create(['email' => 'antigo@example.com']);
        $other = User::factory()->create();
        $link = $this->requestLink($user, 'novo@example.com');

        $changed = [
            str_replace(bin2hex('novo@example.com'), bin2hex('meu@example.com'), $link),
            str_replace("/change/{$user->id}/", "/change/{$other->id}/", $link),
            preg_replace('/expires=\d+/', 'expires=9999999999', $link),
            strtok($link, '?'),
        ];
        foreach ($changed as $url) {
            $this->postJson($url)->assertForbidden()
                ->assertJsonPath('detail', 'Este link venceu ou não é válido. Peça a troca de novo em Minha conta.');
        }

        $this->postJson('/api/auth/password/reset', [
            'email' => 'antigo@example.com', 'token' => Password::createToken($user), 'password' => 'nova-senha',
        ])->assertOk();
        $this->postJson($link)->assertForbidden();

        $late = $this->requestLink($user->refresh(), 'novo@example.com', 'nova-senha');
        $this->travel(25)->hours();
        $this->postJson($late)->assertForbidden();
        $this->assertSame('antigo@example.com', $user->refresh()->email);
    }

    public function test_only_the_last_address_reached_by_a_link_counts(): void
    {
        $user = User::factory()->create();
        $first = $this->requestLink($user, 'primeiro@example.com');
        $second = $this->requestLink($user, 'segundo@example.com');

        $this->postJson($second)->assertOk();
        $this->postJson($first)->assertForbidden();
        $this->assertSame('segundo@example.com', $user->refresh()->email);
    }

    public function test_address_in_use_is_refused_when_asked_and_when_confirmed(): void
    {
        User::factory()->create(['email' => 'ocupado@example.com']);
        $user = User::factory()->create(['email' => 'ana@example.com']);
        $this->postJson('/api/auth/email/change')->assertUnauthorized();
        $this->actingAs($user, 'api');

        $this->postJson('/api/auth/email/change', ['current_password' => 'password', 'email' => 'Ocupado@example.com'])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', 'Este e-mail já tem uma conta.');
        $this->postJson('/api/auth/email/change', ['current_password' => 'password', 'email' => 'ANA@example.com'])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', 'Este já é o e-mail da sua conta.');
        $this->postJson('/api/auth/email/change', ['current_password' => 'errada', 'email' => 'novo@example.com'])
            ->assertUnprocessable()->assertJsonPath('errors.current_password.0', 'A senha atual não confere.');
        Mail::assertNothingSent();

        $link = $this->requestLink($user, 'novo@example.com');
        User::factory()->create(['email' => 'novo@example.com']);
        $this->postJson($link)->assertUnprocessable()->assertJsonPath('errors.email.0', 'Este e-mail já tem uma conta.');
        $this->assertSame('ana@example.com', $user->refresh()->email);
    }

    public function test_registration_and_login_ignore_letter_case(): void
    {
        $account = ['name' => 'Ana Lima', 'email' => 'Ana@Example.com', 'password' => 'password'];
        $this->postJson('/api/auth/register', $account)->assertCreated()->assertJsonPath('result.user.email', 'ana@example.com');
        $this->postJson('/api/auth/register', ['email' => 'ANA@example.com'] + $account)->assertUnprocessable();
        $this->postJson('/api/auth/login', ['email' => 'ANA@EXAMPLE.COM', 'password' => 'password'])->assertOk();
    }

    public function test_queued_messages_are_encrypted_because_links_open_accounts(): void
    {
        config(['queue.default' => 'database']);
        $user = User::factory()->create(['email' => 'ana@example.com']);
        SendPetGuardianEmailJob::queueFor($user, new ChangeEmailMail($user, 'novo@example.com'), 'novo@example.com');

        $this->assertStringNotContainsString('novo@example.com', (string) DB::table('jobs')->value('payload'));
        $this->assertSame(1, Queue::connection('database')->size());

        $this->artisan('queue:work', ['--once' => true])->assertSuccessful();
        Mail::assertSent(ChangeEmailMail::class, 'novo@example.com');
    }

    /** Asks for the change and returns the API address behind the link of the e-mail. */
    private function requestLink(User $user, string $email, string $password = 'password'): string
    {
        $this->actingAs($user, 'api')
            ->postJson('/api/auth/email/change', ['current_password' => $password, 'email' => $email])->assertOk();
        $html = Mail::sent(ChangeEmailMail::class)->last()->render();
        $this->assertSame(1, preg_match('#href="[^"]*/verify-email\?([^"]*)"#', $html, $found));
        parse_str(html_entity_decode($found[1]), $values);

        return "/api/auth/email/change/{$values['id']}/{$values['hash']}?address={$values['address']}&expires={$values['expires']}&signature={$values['signature']}";
    }
}
