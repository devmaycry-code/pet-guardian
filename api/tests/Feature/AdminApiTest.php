<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\TemporaryHome;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    private const ORGANIZATION = ['name' => 'Patas do Sul', 'description' => 'Resgate', 'city' => 'Curitiba', 'state' => 'PR'];

    private const HOME = ['description' => 'Lar', 'capacity' => 3, 'city' => 'Curitiba', 'state' => 'PR'];

    public static function adminRoutes(): array
    {
        return [
            ['GET', 'organizations'],
            ['GET', 'temporary-homes'],
            ['GET', 'reports'],
            ['PATCH', 'organizations/1/verification'],
            ['PATCH', 'temporary-homes/1/verification'],
            ['PATCH', 'reports/1'],
        ];
    }

    #[DataProvider('adminRoutes')]
    public function test_admin_routes_reject_everyone_else(string $method, string $path): void
    {
        $owner = $this->user(UserRole::ONG);
        $owner->organization()->create(self::ORGANIZATION + ['slug' => 'patas']);
        $owner->temporaryHome()->create(self::HOME);
        $this->report('organization', 1, $owner);

        $this->json($method, "/api/admin/{$path}")->assertUnauthorized();

        foreach ([UserRole::USER, UserRole::ONG, UserRole::TEMPORARY_HOME, UserRole::VETERINARIAN] as $role) {
            $this->actingAs($this->user($role), 'api')
                ->json($method, "/api/admin/{$path}", ['verified' => true, 'status' => 'DISMISSED', 'resolution_note' => 'x'])
                ->assertForbidden();
        }

        $this->assertFalse(Organization::first()->verified);
    }

    public function test_organization_profile_is_born_unverified_and_unique(): void
    {
        $user = $this->user(UserRole::ONG);
        $this->actingAs($user, 'api');

        $this->postJson('/api/organizations', self::ORGANIZATION + [
            'cnpj' => '11.222.333/0001-81',
            'verified' => true,
            'trust_score' => 100,
            'transparency_score' => 100,
            'user_id' => 999,
        ])->assertCreated()->assertJsonPath('result.verified', false)->assertJsonPath('result.trust_score', 0);

        $this->assertDatabaseHas('organizations', [
            'user_id' => $user->id, 'cnpj' => '11222333000181', 'verified' => false, 'transparency_score' => 0,
        ]);

        $this->postJson('/api/organizations', self::ORGANIZATION)->assertStatus(422);
        $this->postJson('/api/temporary-homes', self::HOME)->assertForbidden();
        $this->assertDatabaseCount('organizations', 1);
    }

    public function test_temporary_home_profile_is_born_unverified_and_unique(): void
    {
        $this->actingAs($this->user(UserRole::TEMPORARY_HOME), 'api');

        $this->postJson('/api/temporary-homes', self::HOME + ['verified' => true])
            ->assertCreated()
            ->assertJsonPath('result.verified', false)
            ->assertJsonPath('result.available_slots', 3);
        $this->postJson('/api/temporary-homes', self::HOME)->assertStatus(422);
        $this->postJson('/api/organizations', self::ORGANIZATION)->assertForbidden();
    }

    public function test_admin_verifies_and_revokes_responsibles(): void
    {
        $organization = $this->user(UserRole::ONG)->organization()->create(self::ORGANIZATION + ['slug' => 'patas', 'cnpj' => '11222333000181']);
        $home = $this->user(UserRole::TEMPORARY_HOME)->temporaryHome()->create(self::HOME);
        $admin = $this->user(UserRole::ADMIN);
        $this->actingAs($admin, 'api');

        $this->getJson('/api/admin/organizations?verified=0')
            ->assertOk()
            ->assertJsonPath('result.meta.total', 1)
            ->assertJsonPath('result.data.0.cnpj', '11222333000181');
        $this->patchJson("/api/admin/organizations/{$organization->id}/verification", ['verified' => true])->assertOk();
        $this->patchJson("/api/admin/temporary-homes/{$home->id}/verification", ['verified' => true])->assertOk();
        $this->getJson('/api/admin/organizations?verified=0')->assertJsonPath('result.meta.total', 0);

        $organization->refresh();
        $this->assertSame([50, $admin->id], [$organization->trust_score, $organization->verified_by]);
        $this->assertNotNull($organization->verified_at);
        $this->assertSame(50, TemporaryHome::first()->trust_score);

        $this->patchJson("/api/admin/organizations/{$organization->id}/verification", ['verified' => false])->assertOk();
        $this->assertSame(0, $organization->refresh()->trust_score);
        $this->assertNull($organization->verified_at);
    }

    public function test_admin_reviews_report_with_justification(): void
    {
        $owner = $this->user(UserRole::ONG);
        $organization = $owner->organization()->create(self::ORGANIZATION + ['slug' => 'patas', 'verified' => true]);
        $pet = Pet::create([
            'organization_id' => $organization->id, 'name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female',
            'age' => '1', 'size' => 'small', 'story' => 's', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
        $reporter = $this->user(UserRole::USER);
        $report = $this->report('pet', $pet->id, $reporter);
        $this->report('pet', 999, $reporter);
        $this->actingAs($this->user(UserRole::ADMIN), 'api');

        $this->getJson('/api/admin/reports?status=OPEN')
            ->assertOk()
            ->assertJsonPath('result.data.0.target_name', 'Luna')
            ->assertJsonPath('result.data.1.target_name', null);
        $this->getJson('/api/admin/reports?status=INVALIDO')->assertStatus(422);

        $url = "/api/admin/reports/{$report->id}";
        $this->patchJson($url, ['status' => 'RESOLVED'])->assertStatus(422);
        $this->patchJson($url, ['status' => 'OPEN'])->assertStatus(422);
        $this->patchJson($url, ['status' => 'REVIEWING'])->assertOk();
        $this->assertNull($report->refresh()->resolved_at);
        $this->patchJson($url, ['status' => 'RESOLVED', 'resolution_note' => 'Comprovado'])
            ->assertOk()
            ->assertJsonPath('result.resolution_note', 'Comprovado');

        $this->assertNotNull($report->refresh()->resolved_at);
        $this->assertSame(30, $organization->refresh()->trust_score);

        $mine = $this->actingAs($reporter, 'api')->getJson('/api/reports/my')->assertOk();
        $this->assertStringNotContainsString('Comprovado', $mine->getContent());
    }

    public function test_public_pet_profile_does_not_expose_internal_home_fields(): void
    {
        $home = $this->user(UserRole::TEMPORARY_HOME)->temporaryHome()->create(self::HOME);
        Pet::create([
            'temporary_home_id' => $home->id, 'name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female',
            'age' => '1', 'size' => 'small', 'story' => 's', 'city' => 'Curitiba', 'state' => 'PR',
        ]);

        $this->getJson('/api/pets/luna')
            ->assertOk()
            ->assertJsonPath('result.temporary_home.id', $home->id)
            ->assertJsonMissingPath('result.temporary_home.verified_by')
            ->assertJsonMissingPath('result.temporary_home.user_id');
    }

    public function test_promote_command_grants_admin_role(): void
    {
        $user = $this->user(UserRole::USER);

        $this->artisan('admin:promote', ['email' => $user->email])->assertSuccessful();
        $this->assertSame(UserRole::ADMIN, $user->refresh()->role);
        $this->artisan('admin:promote', ['email' => 'nao@existe.test'])->assertFailed();
    }

    private function user(UserRole $role): User
    {
        return User::factory()->create(['role' => $role]);
    }

    private function report(string $type, int $id, User $reporter): Report
    {
        return Report::create([
            'reporter_user_id' => $reporter->id, 'target_type' => $type, 'target_id' => $id,
            'reason' => 'fake_pet', 'description' => 'Teste', 'status' => 'OPEN',
        ]);
    }
}
