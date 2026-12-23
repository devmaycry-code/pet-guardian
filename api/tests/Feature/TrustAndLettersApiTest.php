<?php

namespace Tests\Feature;

use App\Enums\ReportStatus;
use App\Enums\UserRole;
use App\Jobs\OptimizePetAvatarJob;
use App\Mail\PetLetterMail;
use App\Mail\ReportReceivedMail;
use App\Mail\WelcomeMail;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\PetLetter;
use App\Models\Report;
use App\Models\TemporaryHome;
use App\Models\User;
use App\Services\Auth\AuthService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

class TrustAndLettersApiTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Organization $organization;

    private Pet $pet;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();

        $this->owner = User::factory()->create(['role' => UserRole::ONG]);
        $this->organization = Organization::create([
            'user_id' => $this->owner->id,
            'name' => 'ONG Teste',
            'slug' => 'ong-teste',
            'city' => 'Curitiba',
            'state' => 'PR',
            'verified' => true,
            'transparency_score' => 40,
        ]);
        $this->pet = $this->createPet('luna', ['organization_id' => $this->organization->id]);
    }

    public function test_score_follows_verification_and_only_confirmed_reports(): void
    {
        $this->assertSame(70, $this->score());

        $reports = collect(['pet' => $this->pet->id, 'organization' => $this->organization->id])
            ->map(fn (int $id, string $type) => Report::create([
                'reporter_user_id' => $this->owner->id,
                'target_type' => $type,
                'target_id' => $id,
                'reason' => 'fraude',
                'description' => 'Teste',
                'status' => ReportStatus::OPEN,
            ]));
        $this->artisan('trust:recalculate')->assertSuccessful();
        $this->assertSame(70, $this->score());

        $reports['pet']->update(['status' => ReportStatus::RESOLVED]);
        $this->assertSame(50, $this->score());

        $reports['organization']->update(['status' => ReportStatus::RESOLVED]);
        $this->assertSame(30, $this->score());

        $reports['pet']->update(['status' => ReportStatus::DISMISSED]);
        $this->assertSame(50, $this->score());

        $this->organization->refresh()->update(['verified' => false]);
        $this->assertSame(0, $this->score());
    }

    public function test_unverified_responsible_cannot_receive_support(): void
    {
        config()->set('services.payments.simulation_enabled', true);
        $this->organization->update(['verified' => false]);
        $user = User::factory()->create(['role' => UserRole::USER]);
        $donation = ['pet_id' => $this->pet->id, 'amount' => 10, 'payment_method' => 'pix'];

        $this->actingAs($user, 'api');
        $this->postJson('/api/donations', $donation)->assertStatus(422)->assertJsonStructure(['errors' => ['pet_id']]);
        $this->postJson('/api/donations/simulate', $donation)->assertStatus(422);
        $this->postJson('/api/sponsorships', ['pet_id' => $this->pet->id, 'monthly_amount' => 10])->assertStatus(422);
        $this->postJson('/api/sponsorships/checkout', ['organization_id' => $this->organization->id, 'monthly_amount' => 10])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['organization_id']]);

        $this->assertDatabaseCount('donations', 0);
        $this->assertDatabaseCount('sponsorships', 0);
    }

    public function test_verified_temporary_home_can_receive_donation(): void
    {
        $home = TemporaryHome::create([
            'user_id' => User::factory()->create(['role' => UserRole::TEMPORARY_HOME])->id,
            'description' => 'Lar',
            'city' => 'Curitiba',
            'state' => 'PR',
            'verified' => true,
        ]);
        $pet = $this->createPet('thor', ['temporary_home_id' => $home->id]);

        $this->actingAs($this->owner, 'api')
            ->postJson('/api/donations', ['pet_id' => $pet->id, 'amount' => 10, 'payment_method' => 'pix'])
            ->assertCreated();
    }

    public static function timelineTypes(): array
    {
        return [
            'vaccine' => ['vaccine', 'Hoje tomei minha vacina'],
            'treatment' => ['treatment_completed', 'Terminei meu tratamento'],
            'update' => ['UPDATE', null],
            'milestone' => ['milestone', null],
        ];
    }

    #[DataProvider('timelineTypes')]
    public function test_timeline_events_generate_letters_for_followers(string $type, ?string $title): void
    {
        $follower = User::factory()->create();
        $stranger = User::factory()->create();
        $follower->followedPets()->attach($this->pet);

        $this->actingAs($this->owner, 'api')
            ->postJson('/api/pets/luna/timeline', ['title' => 'Novidade', 'content' => 'Texto', 'type' => $type])
            ->assertCreated();

        $this->assertDatabaseCount('pet_letters', $title ? 1 : 0);
        Mail::assertSentCount($title ? 1 : 0);

        if ($title) {
            $this->assertDatabaseHas('pet_letters', ['title' => $title, 'generated_by_ai' => false]);
            Mail::assertSent(PetLetterMail::class, fn ($mail) => $mail->hasTo($follower->email) && ! $mail->hasTo($stranger->email));
        }
    }

    public function test_unknown_timeline_type_is_rejected(): void
    {
        $this->actingAs($this->owner, 'api')
            ->postJson('/api/pets/luna/timeline', ['title' => 'x', 'content' => 'x', 'type' => 'qualquer'])
            ->assertStatus(422);
    }

    public function test_letter_is_created_only_when_status_actually_changes(): void
    {
        $this->actingAs($this->owner, 'api');

        $this->putJson('/api/pets/luna', ['status' => 'ADOPTED'])->assertOk();
        $this->putJson('/api/pets/luna', ['status' => 'ADOPTED', 'name' => 'Lua'])->assertOk();
        $this->assertDatabaseCount('pet_letters', 1);

        $this->putJson('/api/pets/luna', ['status' => 'MEMORIAL'])->assertOk();
        $this->assertDatabaseCount('pet_letters', 2);
    }

    public function test_welcome_and_report_emails_are_sent(): void
    {
        $this->postJson('/api/auth/register', ['name' => 'Ana', 'email' => 'ana@test.local', 'password' => 'password'])
            ->assertCreated();
        $this->app->make(AuthService::class)->confirmEmail(User::query()->where('email', 'ana@test.local')->firstOrFail());
        Mail::assertSent(WelcomeMail::class, 'ana@test.local');

        $this->actingAs($this->owner, 'api')
            ->postJson('/api/reports', ['target_type' => 'pet', 'target_id' => 1, 'reason' => 'x', 'description' => 'x'])
            ->assertCreated();
        Mail::assertSent(ReportReceivedMail::class, $this->owner->email);
    }

    public function test_registration_survives_queue_failure(): void
    {
        Queue::shouldReceive('connection')->andThrow(new RuntimeException('fila fora do ar'));

        $this->postJson('/api/auth/register', ['name' => 'Ana', 'email' => 'ana@test.local', 'password' => 'password'])
            ->assertCreated();
    }

    public function test_emails_render_without_turning_user_text_into_links(): void
    {
        $letter = new PetLetter(['title' => 'Oi', 'content' => 'Sou [clique](https://golpe.test)']);

        $html = (new PetLetterMail($this->pet, $letter))->render();

        $this->assertStringContainsString('/pets/luna', $html);
        $this->assertStringNotContainsString('href="https://golpe.test"', $html);
        $this->assertStringContainsString('/my-pets', (new WelcomeMail(new User(['name' => 'Ana', 'role' => 'USER'])))->render());
        $this->assertStringContainsString('/responsible-profile', (new WelcomeMail(new User(['name' => 'Patinhas', 'role' => 'ONG'])))->render());
        $this->assertStringContainsString('/reports', (new ReportReceivedMail(new Report))->render());
    }

    public function test_avatar_job_resizes_large_images(): void
    {
        Storage::fake('public');

        foreach (['jpg', 'png', 'webp'] as $extension) {
            $path = UploadedFile::fake()->image("pet.{$extension}", 2400, 1200)->storeAs('pets', "pet.{$extension}", 'public');
            (new OptimizePetAvatarJob($path))->handle();
            [$width, $height] = getimagesize(Storage::disk('public')->path($path));

            $this->assertSame([1200, 600], [$width, $height]);
        }
    }

    private function score(): int
    {
        return (int) $this->organization->newQuery()->find($this->organization->id)->trust_score;
    }

    private function createPet(string $slug, array $owner): Pet
    {
        return Pet::create($owner + [
            'name' => 'Luna',
            'slug' => $slug,
            'species' => 'dog',
            'gender' => 'female',
            'age' => '2 anos',
            'size' => 'medium',
            'story' => 'Historia',
            'city' => 'Curitiba',
            'state' => 'PR',
        ]);
    }
}
