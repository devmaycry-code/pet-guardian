<?php

namespace Tests\Feature;

use App\Mail\ConfirmEmailMail;
use App\Mail\WelcomeMail;
use App\Models\Pet;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EmailConfirmationApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
    }

    public function test_registration_sends_a_link_that_confirms_without_login_and_welcomes_once(): void
    {
        $this->postJson('/api/auth/register', ['name' => 'Ana Lima', 'email' => 'ana@example.com', 'password' => 'password'])
            ->assertCreated()
            ->assertJsonPath('result.user.email_verified', false);
        Mail::assertSent(ConfirmEmailMail::class, 'ana@example.com');
        Mail::assertNotSent(WelcomeMail::class);

        $user = User::query()->firstOrFail();
        $link = $this->link($user);
        auth('api')->logout();

        $this->postJson($link)->assertOk()->assertJsonPath('title', 'E-mail confirmado');
        $this->postJson($link)->assertOk();

        $this->assertTrue($user->refresh()->hasVerifiedEmail());
        Mail::assertSent(WelcomeMail::class, 1);
    }

    public function test_changed_or_expired_links_are_refused(): void
    {
        $user = User::factory()->unverified()->create();
        $other = User::factory()->unverified()->create();
        $link = $this->link($user);

        $changedUser = str_replace("/verify/{$user->id}/", "/verify/{$other->id}/", $link);
        $changedExpiry = preg_replace('/expires=\d+/', 'expires=9999999999', $link);

        foreach ([$changedUser, $changedExpiry, strtok($link, '?')] as $changed) {
            $this->postJson($changed)->assertForbidden()
                ->assertJsonPath('detail', 'Este link venceu ou não é válido. Entre no site e peça outro.');
        }

        $user->update(['email' => 'novo@example.com']);
        $this->postJson($link)->assertForbidden();

        $fresh = $this->link($user);
        $this->travel(25)->hours();
        $this->postJson($fresh)->assertForbidden();

        $this->assertSame(0, User::query()->whereNotNull('email_verified_at')->count());
    }

    public function test_resending_is_limited_and_skips_confirmed_accounts(): void
    {
        $this->postJson('/api/auth/email/resend')->assertUnauthorized();

        $this->actingAs(User::factory()->create(), 'api')->postJson('/api/auth/email/resend')->assertOk();
        Mail::assertNothingSent();

        $this->actingAs(User::factory()->unverified()->create(), 'api');
        foreach (range(1, 5) as $ignored) {
            $this->postJson('/api/auth/email/resend')->assertOk();
            $this->postJson('/api/auth/email/resend')->assertTooManyRequests();
            $this->travel(61)->seconds();
        }
        $this->postJson('/api/auth/email/resend')->assertTooManyRequests();
        Mail::assertSent(ConfirmEmailMail::class, 5);
    }

    public function test_unconfirmed_account_reads_follows_and_likes_but_does_not_publish_or_contact(): void
    {
        $user = User::factory()->unverified()->create();
        $pet = Pet::query()->create([
            'user_id' => $user->id, 'name' => 'Mel', 'slug' => 'mel', 'species' => 'cat', 'gender' => 'female',
            'age' => '2 anos', 'size' => 'small', 'story' => 'x', 'city' => 'Joinville', 'state' => 'SC',
        ]);
        $post = $pet->timelinePosts()->create(['user_id' => $user->id, 'title' => 'Oi', 'content' => 'x', 'type' => 'UPDATE']);
        $this->actingAs($user, 'api');

        $blocked = [
            ['post', '/api/organizations'], ['post', '/api/temporary-homes'], ['post', '/api/pets'], ['put', '/api/pets/mel'],
            ['post', '/api/pets/mel/timeline'], ['post', '/api/pets/mel/help'], ['post', '/api/pets/mel/help/offers'], ['post', '/api/reports'],
        ];
        foreach ($blocked as [$method, $url]) {
            $this->json($method, $url)->assertForbidden()->assertJsonPath('detail', 'Confirme seu e-mail para continuar.');
        }

        $this->getJson('/api/auth/me')->assertOk()->assertJsonPath('result.email_verified', false);
        $this->postJson('/api/pets/mel/follow')->assertSuccessful();
        $this->postJson("/api/timeline/{$post->id}/like")->assertOk();
        $this->getJson('/api/feed')->assertOk();

        $user->markEmailAsVerified();
        foreach ($blocked as [$method, $url]) {
            $this->assertNotSame('Confirme seu e-mail para continuar.', $this->json($method, $url)->json('detail'));
        }
        $this->putJson('/api/pets/mel', ['name' => 'Melissa'])->assertOk();
    }

    /** API address behind the link of the e-mail, as the site page builds it. */
    private function link(User $user): string
    {
        $html = (new ConfirmEmailMail($user))->render();
        $this->assertSame(1, preg_match('#href="([^"]*/verify-email\?[^"]*)"#', $html, $found));
        parse_str((string) parse_url(html_entity_decode($found[1]), PHP_URL_QUERY), $values);

        return "/api/auth/email/verify/{$values['id']}/{$values['hash']}?expires={$values['expires']}&signature={$values['signature']}";
    }
}
