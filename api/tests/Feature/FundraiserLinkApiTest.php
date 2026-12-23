<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Pet;
use App\Models\TimelinePost;
use App\Models\User;
use App\Rules\FundraiserUrl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class FundraiserLinkApiTest extends TestCase
{
    use RefreshDatabase;

    private const URL = 'https://www.vakinha.com.br/vaquinha/cirurgia-da-mel';

    private User $tutor;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tutor = User::factory()->create(['role' => UserRole::USER, 'name' => 'Marina Rocha', 'email' => 'marina@example.com']);
        Pet::query()->create([
            'user_id' => $this->tutor->id, 'name' => 'Mel', 'slug' => 'mel', 'species' => 'cat', 'gender' => 'female',
            'age' => '2 anos', 'size' => 'small', 'story' => 'x', 'city' => 'Joinville', 'state' => 'SC',
        ]);
    }

    public function test_tutor_publishes_a_fundraiser_seen_in_profile_and_feed(): void
    {
        $fundraiser = ['url' => self::URL, 'site' => 'Vakinha', 'published_by' => 'Marina'];
        $this->publish(self::URL)->assertCreated()->assertJsonPath('result.fundraiser', $fundraiser);
        $this->publish(null)->assertCreated()->assertJsonPath('result.fundraiser', null);

        $this->getJson('/api/pets/mel/timeline')->assertOk()->assertJsonPath('result.1.fundraiser', $fundraiser)
            ->assertDontSee('Rocha')->assertDontSee('marina@example.com');

        $this->actingAs($follower = User::factory()->create(), 'api');
        $follower->followedPets()->attach(Pet::query()->value('id'));
        $this->getJson('/api/feed')->assertOk()->assertJsonPath('result.data.1.fundraiser', $fundraiser)
            ->assertJsonPath('result.data.1.pet', ['id' => Pet::query()->value('id'), 'name' => 'Mel', 'slug' => 'mel']);
    }

    public function test_every_known_site_is_accepted_with_and_without_www(): void
    {
        foreach (config('fundraisers.sites') as $host => $name) {
            $this->assertSame($name, FundraiserUrl::siteName("https://{$host}/campanha"));
            $this->assertSame($name, FundraiserUrl::siteName('https://www.'.strtoupper($host).'/a/b?ref=x#y'));
        }
    }

    public static function refusedLinks(): array
    {
        return array_map(fn (string $url): array => [$url], [
            'no https' => 'http://www.vakinha.com.br/vaquinha/x',
            'lookalike suffix' => 'https://vakinha.com.br.golpe.com/vaquinha/x',
            'lookalike prefix' => 'https://golpevakinha.com.br/vaquinha/x',
            'unknown subdomain' => 'https://golpe.vakinha.com.br/vaquinha/x',
            'known site in the path' => 'https://golpe.com/vakinha.com.br/x',
            'user part' => 'https://vakinha.com.br@golpe.com/x',
            'credentials' => 'https://ana:123@vakinha.com.br/x',
            'port' => 'https://vakinha.com.br:8443/x',
            'backslash' => 'https://vakinha.com.br\\@golpe.com/x',
            'backslash in the path' => 'https://vakinha.com.br/x\\y',
            'script' => 'javascript:alert(1)//vakinha.com.br/x',
            'no protocol' => 'vakinha.com.br/vaquinha/x',
            'line break' => "https://vakinha.com.br/x\nhttps://golpe.com",
            'home page' => 'https://www.vakinha.com.br/',
            'home page without slash' => 'https://www.vakinha.com.br',
            'home page with query' => 'https://www.vakinha.com.br/?ref=1',
        ]);
    }

    #[DataProvider('refusedLinks')]
    public function test_other_addresses_are_refused(string $url): void
    {
        $this->publish($url)->assertUnprocessable()->assertJsonStructure(['errors' => ['donation_url']]);
        $this->assertDatabaseCount('timeline_posts', 0);
    }

    public function test_site_removed_from_the_list_stops_being_linked(): void
    {
        $this->publish(self::URL);
        config(['fundraisers.sites' => ['apoia.se' => 'APOIA.se']]);

        $this->getJson('/api/pets/mel/timeline')->assertOk()->assertJsonPath('result.0.fundraiser', null)->assertDontSee('vakinha');
    }

    public function test_only_the_caretaker_and_the_team_delete_an_update(): void
    {
        $this->publish(self::URL);
        $this->publish(null);
        [$first, $second] = TimelinePost::query()->pluck('id');

        $this->app['auth']->forgetGuards();
        $this->deleteJson("/api/timeline/{$first}")->assertUnauthorized();
        $this->actingAs(User::factory()->create(), 'api')->deleteJson("/api/timeline/{$first}")->assertForbidden();
        $this->actingAs($this->tutor, 'api')->deleteJson("/api/timeline/{$first}")->assertOk();
        $this->actingAs(User::factory()->create(['role' => UserRole::ADMIN]), 'api')->deleteJson("/api/timeline/{$second}")->assertOk();
        $this->assertDatabaseCount('timeline_posts', 0);
    }

    private function publish(?string $url)
    {
        return $this->actingAs($this->tutor, 'api')
            ->postJson('/api/pets/mel/timeline', ['title' => 'Cirurgia', 'content' => 'Ela precisa operar.', 'donation_url' => $url]);
    }
}
