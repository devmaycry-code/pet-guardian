<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\TemporaryHome;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PermissionsApiTest extends TestCase
{
    use RefreshDatabase;

    public static function registrationRoles(): array
    {
        return [
            'admin' => ['ADMIN', 422],
            'veterinarian' => ['VETERINARIAN', 422],
            'user' => ['USER', 201],
            'ong' => ['ONG', 201],
            'temporary home' => ['TEMPORARY_HOME', 201],
        ];
    }

    #[DataProvider('registrationRoles')]
    public function test_registration_only_accepts_public_roles(string $role, int $status): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Teste',
            'email' => 'teste@test.local',
            'password' => 'password',
            'role' => $role,
        ])->assertStatus($status);

        $this->assertDatabaseCount('users', $status === 201 ? 1 : 0);
    }

    public function test_ong_cannot_create_pet_for_another_organization(): void
    {
        $own = $this->organization('propria');
        $other = $this->organization('alheia');

        $this->actingAs($own->user, 'api')
            ->postJson('/api/pets', $this->petPayload(['organization_id' => $other->id]))
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['organization_id']]);

        $this->actingAs($own->user, 'api')
            ->postJson('/api/pets', $this->petPayload())
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['organization_id']]);

        $this->assertDatabaseCount('pets', 0);
    }

    public function test_temporary_home_can_only_create_pet_for_itself(): void
    {
        $home = $this->home();
        $other = $this->home();

        $this->actingAs($home->user, 'api')
            ->postJson('/api/pets', $this->petPayload(['temporary_home_id' => $home->id]))
            ->assertCreated()
            ->assertJsonPath('result.temporary_home_id', $home->id);

        $this->actingAs($home->user, 'api')
            ->postJson('/api/pets', $this->petPayload(['slug' => 'luna-2', 'temporary_home_id' => $other->id]))
            ->assertStatus(422);
    }

    public function test_pet_cannot_be_moved_to_another_organization_but_keeps_existing_links(): void
    {
        $organization = $this->organization('propria');
        $other = $this->organization('alheia');
        $home = $this->home();
        $pet = Pet::create($this->petPayload([
            'organization_id' => $organization->id,
            'temporary_home_id' => $home->id,
        ]));

        $this->actingAs($organization->user, 'api')
            ->putJson('/api/pets/luna', ['organization_id' => $other->id])
            ->assertStatus(422);

        $this->actingAs($home->user, 'api')
            ->putJson('/api/pets/luna', [
                'organization_id' => $organization->id,
                'temporary_home_id' => $home->id,
                'name' => 'Luna Nova',
            ])
            ->assertOk();

        $this->assertSame('Luna Nova', $pet->refresh()->name);
        $this->assertSame($organization->id, $pet->organization_id);
    }

    public function test_admin_can_create_pet_for_any_organization(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin, 'api')
            ->postJson('/api/pets', $this->petPayload(['organization_id' => $this->organization('alheia')->id]))
            ->assertCreated();
    }

    public function test_need_cannot_declare_its_own_collected_amount(): void
    {
        $organization = $this->organization('propria');
        Pet::create($this->petPayload(['organization_id' => $organization->id]));

        $this->actingAs($organization->user, 'api')
            ->postJson('/api/pets/luna/needs', [
                'title' => 'Racao',
                'description' => 'Racao do mes',
                'type' => 'food',
                'goal_amount' => 100,
                'current_amount' => 100,
                'status' => 'FUNDED',
            ])
            ->assertCreated()
            ->assertJsonPath('result.current_amount', '0.00')
            ->assertJsonPath('result.status', 'OPEN');
    }

    private function organization(string $slug): Organization
    {
        return Organization::create([
            'user_id' => User::factory()->create(['role' => UserRole::ONG])->id,
            'name' => $slug,
            'slug' => $slug,
            'city' => 'Curitiba',
            'state' => 'PR',
        ]);
    }

    private function home(): TemporaryHome
    {
        return TemporaryHome::create([
            'user_id' => User::factory()->create(['role' => UserRole::TEMPORARY_HOME])->id,
            'description' => 'Lar',
            'city' => 'Curitiba',
            'state' => 'PR',
        ]);
    }

    private function petPayload(array $overrides = []): array
    {
        return $overrides + [
            'name' => 'Luna',
            'slug' => 'luna',
            'species' => 'cat',
            'gender' => 'female',
            'age' => '1 ano',
            'size' => 'pequeno',
            'story' => 'Historia',
            'city' => 'Curitiba',
            'state' => 'PR',
        ];
    }
}
