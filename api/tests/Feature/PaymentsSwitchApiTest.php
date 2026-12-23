<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentsSwitchApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_money_endpoint_disappears_while_payments_are_off(): void
    {
        $owner = User::factory()->create(['role' => UserRole::ONG]);
        $organization = Organization::query()->create([
            'user_id' => $owner->id, 'name' => 'Patinhas', 'slug' => 'patinhas', 'description' => 'x', 'email' => 'x@example.com',
            'city' => 'Joinville', 'state' => 'SC', 'verified' => true,
        ]);
        $pet = Pet::query()->create([
            'organization_id' => $organization->id, 'name' => 'Mel', 'slug' => 'mel', 'species' => 'cat', 'gender' => 'female',
            'age' => '2 anos', 'size' => 'small', 'story' => 'x', 'city' => 'Joinville', 'state' => 'SC',
        ]);
        $pet->needs()->create(['title' => 'Cirurgia', 'description' => 'x', 'type' => 'medical', 'goal_amount' => 100, 'urgency_level' => 'HIGH', 'status' => 'OPEN']);

        $this->getJson('/api/pets/mel')->assertOk()->assertJsonCount(1, 'result.needs');
        $this->getJson('/api/transparency')->assertOk();

        config(['services.payments.enabled' => false]);
        $this->actingAs($owner, 'api');

        foreach ([
            ['get', 'pets/mel/needs'], ['post', 'pets/mel/needs'], ['get', 'pets/mel/transparency'], ['get', 'transparency'],
            ['get', 'transparency/summary'], ['post', 'webhooks/stripe'], ['post', 'donations'], ['post', 'donations/simulate'],
            ['get', 'donations/my'], ['post', 'sponsorships'], ['post', 'sponsorships/checkout'], ['get', 'sponsorships/my'],
        ] as [$method, $url]) {
            $this->json($method, "/api/{$url}")->assertNotFound();
        }

        $this->getJson('/api/pets/mel')->assertOk()->assertJsonMissingPath('result.needs');
        $this->getJson('/api/pets')->assertOk()->assertJsonMissingPath('result.data.0.needs');
        $this->getJson('/api/runtime')->assertOk()->assertJsonPath('result.payments_enabled', false);
        $this->assertFalse($this->chargesAreDue());

        config(['services.payments.enabled' => true]);
        $this->assertTrue($this->chargesAreDue());
    }

    private function chargesAreDue(): bool
    {
        $event = collect($this->app->make(Schedule::class)->events())
            ->first(fn ($event): bool => str_contains($event->command, 'support:process-recurring-charges'));

        return $event->filtersPass($this->app);
    }
}
