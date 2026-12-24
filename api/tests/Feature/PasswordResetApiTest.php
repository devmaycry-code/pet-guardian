<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PasswordResetApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
    }

    public function test_answer_does_not_tell_whether_the_account_exists(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $known = $this->postJson('/api/auth/password/forgot', ['email' => 'Ana@Example.com'])->assertOk();
        $unknown = $this->postJson('/api/auth/password/forgot', ['email' => 'ninguem@example.com'])->assertOk();
        $this->assertSame($known->json(), $unknown->json());

        $this->postJson('/api/auth/password/forgot', ['email' => 'ANA@example.com'])->assertTooManyRequests();
        $this->postJson('/api/auth/password/forgot', ['email' => 'ninguem@example.com'])->assertTooManyRequests();
        $this->postJson('/api/auth/password/forgot', ['email' => ['x']])->assertUnprocessable();

        Mail::assertSent(ResetPasswordMail::class, 1);
        Mail::assertSent(ResetPasswordMail::class, 'ana@example.com');
    }

    public function test_requests_for_one_address_are_limited_by_the_hour(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        foreach (range(1, 5) as $ignored) {
            $this->postJson('/api/auth/password/forgot', ['email' => 'ana@example.com'])->assertOk();
            $this->travel(61)->seconds();
        }
        $this->postJson('/api/auth/password/forgot', ['email' => 'ana@example.com'])->assertTooManyRequests();

        Mail::assertSent(ResetPasswordMail::class, 5);
    }

    public function test_link_changes_the_password_once_ends_sessions_and_confirms_the_address(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'ana@example.com']);
        $session = auth('api')->login($user);
        $link = $this->requestLink('ana@example.com');

        $this->postJson('/api/auth/password/reset', $link + ['password' => 'curta'])->assertUnprocessable();
        $this->postJson('/api/auth/password/reset', $link + ['password' => 'nova-senha'])
            ->assertOk()->assertJsonPath('title', 'Senha alterada')->assertJsonMissingPath('result.access_token');
        $this->postJson('/api/auth/password/reset', $link + ['password' => 'mais-uma-senha'])->assertForbidden();

        $this->assertTrue($user->refresh()->hasVerifiedEmail());
        Mail::assertSent(WelcomeMail::class, 1);

        auth('api')->forgetUser();
        $this->withToken($session)->getJson('/api/auth/me')->assertUnauthorized();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertUnprocessable();
        $this->postJson('/api/auth/login', ['email' => 'Ana@example.com', 'password' => 'nova-senha'])->assertOk();
    }

    public function test_wrong_replaced_expired_or_foreign_links_are_refused(): void
    {
        $user = User::factory()->create(['email' => 'ana@example.com']);
        User::factory()->create(['email' => 'bia@example.com']);

        $replaced = $this->requestLink('ana@example.com');
        $this->travel(61)->seconds();
        $current = $this->requestLink('ana@example.com');

        $refused = [$replaced, ['token' => 'x'] + $current, ['email' => 'bia@example.com'] + $current, ['email' => 'ninguem@example.com'] + $current];
        foreach ($refused as $link) {
            $this->postJson('/api/auth/password/reset', $link + ['password' => 'nova-senha'])->assertForbidden()
                ->assertJsonPath('detail', 'Este link venceu ou não é válido. Peça outro.');
        }

        $this->travel(61)->minutes();
        $this->postJson('/api/auth/password/reset', $current + ['password' => 'nova-senha'])->assertForbidden();

        $fresh = $this->requestLink('ana@example.com');
        $this->actingAs($user, 'api')
            ->patchJson('/api/auth/password', ['current_password' => 'password', 'password' => 'escolhida-na-conta'])->assertOk();
        $this->postJson('/api/auth/password/reset', $fresh + ['password' => 'nova-senha'])->assertForbidden();
    }

    /** @return array{email: string, token: string} */
    private function requestLink(string $email): array
    {
        $this->postJson('/api/auth/password/forgot', ['email' => $email])->assertOk();
        $html = Mail::sent(ResetPasswordMail::class)->last()->render();
        $this->assertSame(1, preg_match('#href="[^"]*/reset-password\?([^"]*)"#', $html, $found));
        parse_str(html_entity_decode($found[1]), $values);

        return $values;
    }
}
