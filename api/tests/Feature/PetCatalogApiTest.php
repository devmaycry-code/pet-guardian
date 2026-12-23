<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Donation;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\PetNeed;
use App\Models\Sponsorship;
use App\Models\TemporaryHome;
use App\Models\TimelinePost;
use App\Models\TransparencyRecord;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PetCatalogApiTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Organization $organization;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['role' => UserRole::ONG]);
        $this->organization = $this->createOrganization('ong', $this->owner);
    }

    public function test_pets_may_share_a_name_and_the_server_builds_the_address(): void
    {
        $payload = [
            'organization_id' => $this->organization->id, 'species' => 'dog', 'gender' => 'male', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ];
        $create = fn (string $name, array $extra = []): string => $this->actingAs($this->owner, 'api')
            ->postJson('/api/pets', $payload + ['name' => $name] + $extra)->assertCreated()->json('result.slug');

        $this->assertSame('thor', $create('Thor'));
        $this->assertMatchesRegularExpression('/^thor-[a-z0-9]{6}$/', $create('Thor'));
        $this->assertMatchesRegularExpression('/^pet-[a-z0-9]{6}$/', $create('🐶'));
        $this->assertSame('zeca', $create('Zéca', ['slug' => 'escolhido']));

        $this->putJson('/api/pets/zeca', ['name' => 'Novo', 'slug' => 'outro'])->assertOk()->assertJsonPath('result.slug', 'zeca');
    }

    public function test_address_taken_during_creation_gets_a_suffix(): void
    {
        $raced = false;
        Pet::creating(function (Pet $pet) use (&$raced): void {
            if (! $raced) {
                $raced = true;
                $this->pet('Thor', ['slug' => 'thor']);
            }
        });

        $this->actingAs($this->owner, 'api')->postJson('/api/pets', [
            'organization_id' => $this->organization->id, 'name' => 'Thor', 'species' => 'dog', 'gender' => 'male',
            'age' => '1 ano', 'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ])->assertCreated();

        $this->assertDatabaseCount('pets', 2);
    }

    public function test_pages_never_repeat_or_skip_pets_created_at_the_same_time(): void
    {
        $this->freezeTime();
        foreach (range(1, 30) as $index) {
            $this->pet("Pet {$index}");
        }

        $slugs = collect([1, 2, 3])->flatMap(fn (int $page) => $this->getJson("/api/pets?page={$page}")
            ->assertOk()->assertJsonPath('result.meta.total', 30)->json('result.data.*.slug'));

        $this->assertCount(30, $slugs);
        $this->assertCount(30, $slugs->unique());
    }

    public function test_invalid_filters_are_rejected(): void
    {
        foreach (['per_page=0', 'per_page=51', 'page=0', 'sort=name', 'status=x', 'species=x', 'search[]=x'] as $query) {
            $this->getJson("/api/pets?{$query}")->assertUnprocessable();
        }

        $this->getJson('/api/pets?per_page=50')->assertOk();
    }

    public function test_urgency_order_skips_finished_journeys(): void
    {
        $this->pet('Critico', ['urgency_level' => 'CRITICAL']);
        $this->pet('Adotado', ['urgency_level' => 'CRITICAL', 'status' => 'ADOPTED']);
        $this->pet('Memorial', ['urgency_level' => 'CRITICAL', 'status' => 'MEMORIAL']);
        $this->pet('Baixo', ['urgency_level' => 'LOW']);
        $this->pet('Alto', ['urgency_level' => 'HIGH']);

        $this->assertSame(
            ['Critico', 'Alto', 'Baixo'],
            $this->getJson('/api/pets?sort=urgency')->assertOk()->json('result.data.*.name')
        );
    }

    public function test_followed_and_managed_filters_belong_to_the_user(): void
    {
        $this->getJson('/api/pets?followed=1')->assertUnauthorized();
        $this->getJson('/api/pets?managed=1')->assertUnauthorized();

        $homeUser = User::factory()->create(['role' => UserRole::TEMPORARY_HOME]);
        $home = TemporaryHome::create(['user_id' => $homeUser->id, 'description' => 'Lar', 'city' => 'Curitiba', 'state' => 'PR']);
        $stranger = $this->createOrganization('outra', User::factory()->create(['role' => UserRole::ONG]));
        $mine = $this->pet('Meu');
        $this->pet('Do lar', ['organization_id' => null, 'temporary_home_id' => $home->id]);
        $other = $this->pet('De outra', ['organization_id' => $stranger->id]);
        $this->owner->followedPets()->attach($other);
        $homeUser->followedPets()->attach($mine);

        $names = fn (User $user, string $query) => $this->actingAs($user, 'api')->getJson("/api/pets?{$query}")
            ->assertOk()->json('result.data.*.name');

        $this->assertSame(['Meu'], $names($this->owner, 'managed=1'));
        $this->assertSame(['Do lar'], $names($homeUser, 'managed=1'));
        $this->assertSame(['De outra'], $names($this->owner, 'followed=1'));
        $this->assertSame([], $names($this->owner, 'followed=1&search=meu'));
    }

    public function test_feed_brings_only_followed_pets_newest_first(): void
    {
        $this->getJson('/api/feed')->assertUnauthorized();

        $followed = $this->pet('Seguido');
        $ignored = $this->pet('Ignorado');
        $this->owner->followedPets()->attach($followed);
        $post = fn (Pet $pet, string $title) => TimelinePost::create([
            'pet_id' => $pet->id, 'user_id' => $this->owner->id, 'title' => $title, 'content' => 'x',
        ]);
        $post($followed, 'Antiga')->likes()->attach($this->owner);
        $post($ignored, 'De outro pet');
        $post($followed, 'Nova');

        $this->actingAs($this->owner, 'api')->getJson('/api/feed')->assertOk()
            ->assertJsonPath('result.meta.total', 2)
            ->assertJsonPath('result.data.0.title', 'Nova')
            ->assertJsonPath('result.data.0.liked', false)
            ->assertJsonPath('result.data.1.liked', true)
            ->assertJsonPath('result.data.1.likes_count', 1)
            ->assertJsonPath('result.data.1.pet', ['id' => $followed->id, 'name' => 'Seguido', 'slug' => 'seguido']);
    }

    public function test_transparency_summary_covers_every_pet(): void
    {
        foreach (range(1, 15) as $index) {
            $need = PetNeed::create([
                'pet_id' => $this->pet("Pet {$index}")->id, 'title' => 'x', 'description' => 'x', 'type' => 'food',
                'goal_amount' => 100, 'current_amount' => 10.5,
            ]);
        }
        TransparencyRecord::create([
            'organization_id' => $this->organization->id, 'pet_need_id' => $need->id, 'title' => 'x', 'description' => 'x', 'amount' => 40.25,
        ]);

        $this->getJson('/api/transparency/summary')->assertOk()
            ->assertJsonPath('result', ['raised_total' => 157.5, 'spent_total' => 40.25, 'verified_organizations' => 1]);
    }

    public function test_supports_and_donations_bring_the_name_of_the_pet(): void
    {
        $target = ['user_id' => $this->owner->id, 'pet_id' => $this->pet('Thor')->id, 'target_type' => 'pet', 'target_identifier' => '1'];
        Sponsorship::create($target + ['monthly_amount' => 10]);
        Donation::create($target + ['amount' => 10, 'payment_method' => 'pix', 'status' => 'PAID']);

        $this->actingAs($this->owner, 'api')->getJson('/api/sponsorships/my')->assertOk()
            ->assertJsonPath('result.0.pet.name', 'Thor');
        $this->getJson('/api/donations/my')->assertOk()->assertJsonPath('result.0.pet.name', 'Thor');
    }

    private function pet(string $name, array $data = []): Pet
    {
        return Pet::create($data + [
            'organization_id' => $this->organization->id, 'name' => $name, 'slug' => str($name)->slug()->value(), 'species' => 'dog',
            'gender' => 'male', 'age' => '1 ano', 'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
    }

    private function createOrganization(string $slug, User $user): Organization
    {
        return Organization::create([
            'user_id' => $user->id, 'name' => $slug, 'slug' => $slug, 'description' => 'ONG',
            'city' => 'Curitiba', 'state' => 'PR', 'verified' => $slug === 'ong',
        ]);
    }
}
