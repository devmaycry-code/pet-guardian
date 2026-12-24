<?php

namespace Tests\Feature;

use App\Mail\ConfirmEmailMail;
use App\Mail\WelcomeMail;
use App\Models\User;
use App\Services\Auth\AuthService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Lcobucci\JWT\Encoding\JoseEncoder;
use Tests\TestCase;

class GoogleLoginTest extends TestCase
{
    use RefreshDatabase;

    private \OpenSSLAsymmetricKey $key;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google.client_id' => 'web-client']);
        Mail::fake();
        $this->key = openssl_pkey_new(['private_key_bits' => 2048]);
        Http::preventStrayRequests();
        Http::fake([
            'https://www.googleapis.com/oauth2/v1/certs' => Http::response([
                'test' => openssl_pkey_get_details($this->key)['key'],
            ], 200, ['Cache-Control' => 'public, max-age=3600']),
        ]);
    }

    public function test_google_creates_a_verified_account_and_returns_a_normal_session(): void
    {
        $credential = $this->credential();
        $token = $this->postJson('/api/auth/google', ['credential' => $credential, 'role' => 'ONG'])
            ->assertOk()->assertJsonPath('result.user.email', 'ana@gmail.com')
            ->assertJsonPath('result.user.email_verified', true)
            ->assertJsonPath('result.user.role', 'ONG')
            ->assertJsonMissingPath('result.user.google_sub')
            ->json('result.access_token');

        auth('api')->forgetUser();
        app('tymon.jwt')->unsetToken();
        $this->withToken($token)->getJson('/api/auth/me')->assertOk()->assertJsonPath('result.name', 'Ana');
        $this->postJson('/api/auth/google', compact('credential'))->assertUnprocessable();
        $this->postJson('/api/auth/google', ['credential' => $this->credential(), 'role' => 'USER'])
            ->assertOk()->assertJsonPath('result.user.role', 'ONG');
        $this->assertDatabaseCount('users', 1);
        Mail::assertSent(WelcomeMail::class, 1);
        Mail::assertNotSent(ConfirmEmailMail::class);
        Http::assertSentCount(1);
    }

    public function test_linking_requires_the_password_and_preserves_the_account(): void
    {
        $user = User::factory()->create(['email' => 'ana@gmail.com', 'role' => 'TEMPORARY_HOME']);
        $data = ['credential' => $this->credential()];
        $this->postJson('/api/auth/google', $data)->assertJsonValidationErrors('password');
        $this->postJson('/api/auth/google', $data + ['password' => 'wrong'])->assertJsonValidationErrors('password');
        $this->assertNull($user->refresh()->google_sub);
        $this->postJson('/api/auth/google', $data + ['password' => 'password'])
            ->assertOk()->assertJsonPath('result.user.id', $user->id)->assertJsonPath('result.user.role', 'TEMPORARY_HOME');
        $this->assertSame('google-user', $user->refresh()->google_sub);
        $this->postJson('/api/auth/google', ['credential' => $this->credential(['sub' => 'other']), 'password' => 'password'])
            ->assertJsonValidationErrors('credential');
        $this->postJson('/api/auth/google', ['credential' => $this->credential()])->assertOk();
        Mail::assertNothingSent();
        app(AuthService::class)->changeEmail($user, 'novo@example.org');
        $this->assertNull($user->refresh()->google_sub);
    }

    public function test_third_party_mailboxes_require_confirmation_and_unconfirmed_accounts_are_not_linked(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'ana@gmail.com']);
        $this->postJson('/api/auth/google', ['credential' => $this->credential(), 'password' => 'password'])
            ->assertJsonValidationErrors('credential');
        $this->assertNull($user->refresh()->google_sub);
        $this->postJson('/api/auth/google', ['credential' => $this->credential(['email' => 'ana@example.org'])])
            ->assertOk()->assertJsonPath('result.user.email_verified', false);
        Mail::assertSent(ConfirmEmailMail::class, 'ana@example.org');
        $account = User::where('email', 'ana@example.org')->firstOrFail();
        $this->assertTrue(app(AuthService::class)->resetPassword([
            'email' => $account->email, 'token' => Password::createToken($account), 'password' => 'new-password',
        ]));
        $this->assertNull($account->refresh()->google_sub);
    }

    public function test_rejects_invalid_credentials_and_privileged_roles(): void
    {
        foreach ([
            ['iss' => 'another-issuer'], ['aud' => 'another-client'], ['azp' => 'other'],
            ['exp' => time() - 1], ['email_verified' => false], ['nonce' => str_repeat('a', 40)], ['sub' => ''],
        ] as $claims) {
            $this->postJson('/api/auth/google', ['credential' => $this->credential($claims)])->assertJsonValidationErrors('credential');
        }
        $credential = $this->credential();
        $this->postJson('/api/auth/google', ['credential' => $credential, 'role' => 'ADMIN'])->assertJsonValidationErrors('role');
        $this->postJson('/api/auth/google', ['credential' => substr($credential, 0, -10).'AAAAAAAAAA'])->assertJsonValidationErrors('credential');
        $this->postJson('/api/auth/google', ['credential' => 'bad'])->assertJsonValidationErrors('credential');
        $this->assertDatabaseCount('users', 0);
    }

    public function test_disabled_without_client_id(): void
    {
        config(['services.google.client_id' => '']);
        $this->getJson('/api/auth/google')->assertOk()->assertJsonPath('result', null);
        $this->postJson('/api/auth/google', ['credential' => 'test'])->assertServiceUnavailable();
        Http::assertNothingSent();
    }

    private function credential(array $overrides = []): string
    {
        $nonce = $this->getJson('/api/auth/google')->assertOk()->assertJsonPath('result.client_id', 'web-client')->json('result.nonce');
        $encoder = new JoseEncoder;
        $header = $encoder->base64UrlEncode(json_encode(['alg' => 'RS256', 'kid' => 'test']));
        $payload = $encoder->base64UrlEncode(json_encode($overrides + [
            'iss' => 'https://accounts.google.com', 'aud' => 'web-client', 'sub' => 'google-user',
            'iat' => time(), 'exp' => time() + 3600, 'nonce' => $nonce, 'email_verified' => true,
            'email' => 'Ana@gmail.com', 'name' => 'Ana',
        ]));
        openssl_sign("$header.$payload", $signature, $this->key, OPENSSL_ALGO_SHA256);

        return "$header.$payload.".$encoder->base64UrlEncode($signature);
    }
}
