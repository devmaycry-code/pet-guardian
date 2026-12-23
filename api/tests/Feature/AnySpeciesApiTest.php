<?php

namespace Tests\Feature;

use App\Enums\PetSpecies;
use App\Enums\UserRole;
use App\Mail\PetLetterMail;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\PetLetter;
use App\Models\TemporaryHome;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AnySpeciesApiTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Organization $verified;

    private Organization $unverified;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['role' => UserRole::ONG]);
        $this->verified = $this->createOrganization('verificada', true);
        $this->unverified = $this->createOrganization('nova', false);
    }

    public function test_every_listed_species_is_accepted_and_has_an_email_drawing(): void
    {
        foreach (PetSpecies::cases() as $species) {
            $this->store(['slug' => $species->value, 'species' => $species->value, 'species_name' => 'Furão'])
                ->assertCreated()
                ->assertJsonPath('result.species', $species->value)
                ->assertJsonPath('result.species_name', 'Furão')
                ->assertJsonPath('result.wild', false);

            $pet = Pet::query()->where('slug', $species->value)->sole();
            $this->assertFileExists(resource_path("images/mail/{$species->value}.png"));
            $this->assertStringContainsString(
                base64_encode(file_get_contents(resource_path("images/mail/{$species->value}.png"))),
                str_replace("\r\n", '', (new PetLetterMail($pet, new PetLetter(['title' => 'Oi', 'content' => 'Oi'])))->render())
            );
        }
    }

    public function test_unlisted_species_and_unnamed_other_are_rejected(): void
    {
        $this->store(['species' => 'dragon'])->assertUnprocessable()->assertJsonValidationErrors('species');
        $this->store(['species' => 'other'])->assertUnprocessable()
            ->assertJsonPath('errors.species_name.0', 'Escreva qual é o animal.');

        $this->store(['slug' => 'furao', 'species' => 'other', 'species_name' => 'Furão'])->assertCreated();
        $this->putJson('/api/pets/furao', ['name' => 'Novo nome'])->assertOk()->assertJsonPath('result.species_name', 'Furão');
        $this->putJson('/api/pets/furao', ['species_name' => null])->assertUnprocessable();
        $this->putJson('/api/pets/furao', ['species' => 'dog'])->assertOk()->assertJsonPath('result.species_name', null);
        $this->putJson('/api/pets/furao', ['species' => 'other'])->assertUnprocessable();
    }

    public function test_only_verified_organization_can_register_wild_animals(): void
    {
        $home = TemporaryHome::create([
            'user_id' => $this->owner->id, 'description' => 'Lar', 'city' => 'Curitiba', 'state' => 'PR', 'verified' => true,
        ]);
        $wild = ['species' => 'reptile', 'species_name' => 'Jabuti', 'wild' => true];

        $this->store($wild + ['organization_id' => $this->unverified->id])->assertUnprocessable()
            ->assertJsonPath('errors.wild.0', 'Só uma ONG verificada pode cadastrar animais silvestres.');
        $this->store($wild + ['organization_id' => null, 'temporary_home_id' => $home->id])
            ->assertUnprocessable()->assertJsonValidationErrors('wild');
        $this->store($wild + ['slug' => 'tuga'])->assertCreated()->assertJsonPath('result.wild', true);

        // The rule covers the resulting pet on updates.
        $this->putJson('/api/pets/tuga', ['organization_id' => $this->unverified->id])->assertUnprocessable();
        $this->putJson('/api/pets/tuga', ['organization_id' => null])->assertUnprocessable();
        $this->putJson('/api/pets/tuga', ['wild' => false, 'organization_id' => $this->unverified->id])->assertOk();
        $this->putJson('/api/pets/tuga', ['wild' => true])->assertUnprocessable();

        $this->actingAs(User::factory()->create(['role' => UserRole::ADMIN]), 'api')
            ->putJson('/api/pets/tuga', ['wild' => true])->assertOk();
    }

    public function test_only_the_caretaker_deletes_the_pet(): void
    {
        $this->store(['slug' => 'thor'])->assertCreated();

        $this->actingAs(User::factory()->create(['role' => UserRole::ONG]), 'api')
            ->deleteJson('/api/pets/thor')->assertForbidden();
        $this->actingAs($this->owner, 'api')->deleteJson('/api/pets/thor')->assertOk();
        $this->assertDatabaseCount('pets', 0);
    }

    public function test_list_filters_by_species_and_searches_name_city_and_animal(): void
    {
        $this->store(['slug' => 'kiko', 'name' => 'Kiko', 'species' => 'bird', 'species_name' => 'Calopsita', 'city' => 'Joinville']);
        $this->store(['slug' => 'thor', 'name' => 'Thor', 'city' => 'Curitiba']);

        foreach (['species=bird' => 'kiko', 'species=dog' => 'thor', 'search=KIKO' => 'kiko', 'search=joinv' => 'kiko', 'search=calop' => 'kiko', 'search=curitiba' => 'thor'] as $query => $slug) {
            $this->getJson("/api/pets?{$query}")->assertOk()
                ->assertJsonCount(1, 'result.data')->assertJsonPath('result.data.0.slug', $slug);
        }

        // Search terms do not escape the other filters.
        $this->getJson('/api/pets?species=dog&search=kiko')->assertOk()->assertJsonCount(0, 'result.data');
    }

    public function test_migration_keeps_the_original_text_of_unlisted_species(): void
    {
        $migration = require database_path('migrations/2026_12_23_000003_accept_any_species_on_pets.php');
        $migration->down();

        foreach (['dog', 'Gato', 'Furão', 'bird'] as $index => $species) {
            DB::table('pets')->insert([
                'organization_id' => $this->verified->id, 'name' => 'Pet', 'slug' => "pet-{$index}", 'species' => $species, 'gender' => 'male',
                'age' => '1 ano', 'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
            ]);
        }

        $migration->up();

        $this->assertSame(
            [['dog', null], ['cat', null], ['other', 'Furão'], ['bird', null]],
            DB::table('pets')->orderBy('slug')->get()->map(fn ($pet) => [$pet->species, $pet->species_name])->all()
        );
    }

    private function store(array $data)
    {
        return $this->actingAs($this->owner, 'api')->postJson('/api/pets', $data + [
            'organization_id' => $this->verified->id, 'name' => 'Pet', 'slug' => 'pet', 'species' => 'dog', 'gender' => 'unknown',
            'age' => '1 ano', 'size' => 'small', 'story' => 'História', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
    }

    private function createOrganization(string $slug, bool $verified): Organization
    {
        return Organization::create([
            'user_id' => $this->owner->id, 'name' => $slug, 'slug' => $slug, 'description' => 'ONG',
            'city' => 'Curitiba', 'state' => 'PR', 'verified' => $verified,
        ]);
    }
}
