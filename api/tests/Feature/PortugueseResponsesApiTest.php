<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class PortugueseResponsesApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_validation_messages_are_in_portuguese(): void
    {
        $this->postJson('/api/auth/register', ['email' => 'x', 'password' => '123'])
            ->assertStatus(422)
            ->assertJsonPath('title', 'Dados inválidos')
            ->assertJsonPath('errors.name.0', 'O campo nome é obrigatório.')
            ->assertJsonPath('errors.email.0', 'O campo e-mail deve ser um e-mail válido.')
            ->assertJsonPath('errors.password.0', 'O campo senha deve ter pelo menos 8 caracteres.');
    }

    public function test_every_validation_rule_in_use_is_translated(): void
    {
        $sources = implode('', array_map('file_get_contents', [
            ...glob(app_path('Http/Requests/*/*.php')),
            ...glob(app_path('Http/Requests/*/*/*.php')),
        ]));
        $lines = require lang_path('pt_BR/validation.php');

        foreach (array_keys(require base_path('vendor/laravel/framework/src/Illuminate/Translation/lang/en/validation.php')) as $rule) {
            if (preg_match("/'{$rule}[':]/", $sources) && ! in_array($rule, ['custom', 'attributes', 'password'], true)) {
                $this->assertArrayHasKey($rule, $lines);
            }
        }

        preg_match_all("/^\s+'([a-z_]+)' => \[/m", $sources, $fields);
        $this->assertSame([], array_values(array_diff(array_unique($fields[1]), array_keys($lines['attributes']))));
    }

    public function test_http_errors_are_in_portuguese_and_hide_internals(): void
    {
        $this->getJson('/api/pets/missing')->assertNotFound()->assertJsonPath('title', 'Não encontrado')->assertDontSee('App\\\\Models');
        $this->getJson('/api/missing')->assertNotFound()->assertJsonPath('title', 'Não encontrado');
        $this->deleteJson('/api/pets')->assertStatus(405)->assertJsonPath('title', 'Método não permitido')->assertHeader('Allow');
        $this->getJson('/api/auth/me')->assertUnauthorized()->assertJsonPath('title', 'Não autenticado');
        $this->actingAs(User::factory()->create(), 'api')->getJson('/api/admin/reports')
            ->assertForbidden()->assertJsonPath('detail', 'Você não tem permissão para executar esta ação.');
    }

    public function test_abort_message_reaches_the_client(): void
    {
        Route::get('api/abort-test', fn () => abort(403, 'Motivo em português.'));

        $this->getJson('/api/abort-test')->assertForbidden()->assertJsonPath('detail', 'Motivo em português.');
    }

    public function test_unexpected_errors_are_in_portuguese_without_details(): void
    {
        config(['app.debug' => false]);
        Route::get('api/error-test', fn () => throw new \RuntimeException('internal secret'));

        $this->getJson('/api/error-test')->assertStatus(500)->assertJsonPath('title', 'Erro interno')->assertDontSee('internal secret');
    }
}
