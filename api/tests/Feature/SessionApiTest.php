<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;
use Tymon\JWTAuth\Facades\JWTAuth;
use Tymon\JWTAuth\Facades\JWTFactory;

class SessionApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_renewed_session_brings_the_user_and_replaces_the_token(): void
    {
        $user = User::factory()->create();
        $old = auth('api')->login($user);

        $new = $this->asNewRequest()->withToken($old)->postJson('/api/auth/refresh')
            ->assertOk()
            ->assertJsonPath('result.user.id', $user->id)
            ->json('result.access_token');

        $this->asNewRequest()->withToken($new)->getJson('/api/auth/me')->assertOk();
        $this->asNewRequest()->withToken($old)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_changing_the_password_ends_the_other_sessions_and_keeps_this_one(): void
    {
        $user = User::factory()->create();
        $here = auth('api')->login($user);
        $elsewhere = auth('api')->login($user);

        $new = $this->asNewRequest()->withToken($here)
            ->patchJson('/api/auth/password', ['current_password' => 'password', 'password' => 'outra-senha'])
            ->assertOk()->assertJsonPath('title', 'Senha alterada')->assertJsonPath('result.user.id', $user->id)
            ->json('result.access_token');

        foreach ([$here, $elsewhere] as $ended) {
            $this->asNewRequest()->withToken($ended)->getJson('/api/auth/me')->assertUnauthorized();
            $this->asNewRequest()->withToken($ended)->postJson('/api/auth/refresh')->assertUnauthorized();
        }
        $renewed = $this->asNewRequest()->withToken($new)->postJson('/api/auth/refresh')->assertOk()->json('result.access_token');
        $this->asNewRequest()->withToken($renewed)->getJson('/api/auth/me')->assertOk();
    }

    public function test_token_without_the_session_version_still_works_until_the_password_changes(): void
    {
        $user = User::factory()->create();
        $payload = JWTFactory::customClaims(['sub' => $user->id])->make();
        $token = JWTAuth::manager()->encode($payload)->get();
        $this->assertNull($payload->get('session'));

        $this->asNewRequest()->withToken($token)->getJson('/api/auth/me')->assertOk();

        $user->forceFill(['session_version' => 1])->save();
        $this->asNewRequest()->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_changing_the_password_asks_for_the_current_one_a_few_times(): void
    {
        $this->patchJson('/api/auth/password')->assertUnauthorized();

        $user = User::factory()->create();
        $this->actingAs($user, 'api');
        $this->patchJson('/api/auth/password', ['current_password' => 'errada', 'password' => 'outra-senha'])
            ->assertUnprocessable()->assertJsonPath('errors.current_password.0', 'A senha atual não confere.');
        $this->patchJson('/api/auth/password', ['current_password' => 'password', 'password' => 'curta'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->patchJson('/api/auth/password', ['current_password' => 'password', 'password' => 'password'])
            ->assertUnprocessable()->assertJsonPath('errors.password.0', 'Escolha uma senha diferente da atual.');
        $this->patchJson('/api/auth/password')->assertUnprocessable();
        $this->patchJson('/api/auth/password')->assertUnprocessable();
        $this->patchJson('/api/auth/password')->assertTooManyRequests();

        $this->assertTrue(Hash::check('password', $user->refresh()->password));
    }

    /** A test keeps the signed-in user in memory between calls; real requests do not. */
    private function asNewRequest(): static
    {
        auth('api')->forgetUser();
        app('tymon.jwt')->unsetToken();

        return $this;
    }
}
