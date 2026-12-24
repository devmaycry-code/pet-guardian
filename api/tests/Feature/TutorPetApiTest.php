<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Mail\HelpOfferMail;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class TutorPetApiTest extends TestCase
{
    use RefreshDatabase;

    private User $tutor;

    private User $helper;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        $this->tutor = User::factory()->create(['role' => UserRole::USER, 'name' => 'Marina Rocha', 'email' => 'marina@example.com']);
        $this->helper = User::factory()->create(['role' => UserRole::USER, 'name' => 'Caio Lima', 'email' => 'caio@example.com']);
    }

    public function test_tutor_registers_own_pet_and_cannot_choose_reserved_fields(): void
    {
        $this->actingAs($this->tutor, 'api')->postJson('/api/pets', $this->payload([
            'user_id' => $this->helper->id, 'urgency_level' => 'CRITICAL', 'status' => 'ADOPTED', 'avatar' => 'https://evil.example/x.png',
        ]))->assertCreated()
            ->assertJsonPath('result.tutor', ['id' => $this->tutor->id, 'name' => 'Marina'])
            ->assertJsonPath('result.urgency_level', 'LOW')
            ->assertJsonPath('result.status', 'AVAILABLE')
            ->assertJsonPath('result.avatar', null);

        $this->postJson('/api/pets', $this->payload(['wild' => true]))->assertUnprocessable();

        foreach (['/api/pets', '/api/pets/mel'] as $url) {
            $this->getJson($url)->assertOk()->assertDontSee('marina@example.com')->assertDontSee('Rocha');
        }
    }

    public function test_only_the_tutor_manages_the_pet(): void
    {
        $this->pet();
        $post = ['title' => 'x', 'content' => 'x'];

        $this->actingAs($this->helper, 'api');
        $this->putJson('/api/pets/mel', ['name' => 'x'])->assertForbidden();
        $this->postJson('/api/pets/mel/timeline', $post)->assertForbidden();
        $this->postJson('/api/pets/mel/help', ['type' => 'FOOD', 'description' => 'x'])->assertForbidden();
        $this->deleteJson('/api/pets/mel/help')->assertForbidden();
        $this->deleteJson('/api/pets/mel')->assertForbidden();
        $this->assertSame([], $this->getJson('/api/pets?managed=1')->json('result.data'));

        $this->actingAs($this->tutor, 'api');
        $this->putJson('/api/pets/mel', ['name' => 'Melissa', 'urgency_level' => 'CRITICAL'])->assertOk()
            ->assertJsonPath('result.name', 'Melissa')->assertJsonPath('result.urgency_level', 'LOW');
        $this->postJson('/api/pets/mel/timeline', $post)->assertCreated();
        $this->getJson('/api/pets?managed=1')->assertJsonCount(1, 'result.data');
        $this->deleteJson('/api/pets/mel')->assertOk();
        $this->assertDatabaseCount('pets', 0);
    }

    public function test_tutor_pets_never_receive_money(): void
    {
        $pet = $this->pet();
        $need = ['title' => 'x', 'description' => 'x', 'type' => 'food', 'goal_amount' => 10];

        $this->actingAs($this->tutor, 'api')->postJson('/api/pets/mel/needs', $need)->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => UserRole::ADMIN]), 'api')->postJson('/api/pets/mel/needs', $need)->assertForbidden();

        $this->actingAs($this->helper, 'api');
        $this->postJson('/api/donations', ['pet_id' => $pet->id, 'amount' => 10, 'payment_method' => 'pix'])->assertUnprocessable();
        $this->postJson('/api/sponsorships/checkout', ['pet_id' => $pet->id, 'monthly_amount' => 10])->assertUnprocessable();

        $rescued = $this->rescuedPet();
        $this->assertSame([$rescued->id], $this->getJson('/api/pets?supportable=1')->json('result.data.*.id'));
    }

    public function test_help_request_is_unique_while_open(): void
    {
        $pet = $this->pet();
        $this->actingAs($this->tutor, 'api');
        $open = fn (string $type) => $this->postJson('/api/pets/mel/help', ['type' => $type, 'description' => 'Precisamos de ajuda']);

        $open('MONEY')->assertUnprocessable();
        $open('LOST')->assertCreated()->assertJsonPath('result.type', 'LOST');
        $open('FOOD')->assertUnprocessable()->assertJsonValidationErrors('type');

        $this->getJson('/api/pets/mel')->assertJsonPath('result.help_request.description', 'Precisamos de ajuda');
        foreach (['1' => 1, 'LOST' => 1, 'FOOD' => 0] as $filter => $count) {
            $this->getJson("/api/pets?help={$filter}")->assertOk()->assertJsonCount($count, 'result.data');
        }
        $this->getJson('/api/pets?help=x')->assertUnprocessable();

        $this->deleteJson('/api/pets/mel/help')->assertOk();
        $this->getJson('/api/pets/mel')->assertJsonPath('result.help_request', null);
        $open('FOOD')->assertCreated();

        // The database refuses it even if two requests arrive together.
        $this->expectException(UniqueConstraintViolationException::class);
        $pet->helpRequests()->create(['type' => 'VET', 'description' => 'x']);
    }

    public function test_offer_reaches_the_caretaker_without_the_address_of_the_helper(): void
    {
        $this->pet()->helpRequests()->create(['type' => 'FOOD', 'description' => 'x']);
        $offer = fn (User $user) => $this->actingAs($user, 'api')->postJson('/api/pets/mel/help/offers', ['message' => 'Posso levar <b>ração</b> amanhã']);

        $offer($this->helper)->assertCreated();
        $offer($this->helper)->assertUnprocessable()->assertJsonPath('errors.message.0', 'Você já ofereceu ajuda neste pedido.');
        $offer($this->tutor)->assertUnprocessable();

        Mail::assertSentCount(1);
        Mail::assertSent(HelpOfferMail::class, fn (HelpOfferMail $mail): bool => $mail->hasTo('marina@example.com')
            && ! $mail->hasReplyTo('caio@example.com')
            && ! str_contains($mail->render(), 'caio@example.com')
            && str_contains($mail->render(), '/messages/')
            && str_contains($mail->render(), 'Posso levar')
            && ! str_contains($mail->render(), '<b>ração</b>'));

        $this->actingAs($this->tutor, 'api')->deleteJson('/api/pets/mel/help')->assertOk();
        $offer(User::factory()->create())->assertUnprocessable();
    }

    public function test_offers_need_login_and_have_a_daily_limit(): void
    {
        $this->pet();
        $this->postJson('/api/pets/mel/help/offers', ['message' => 'x'])->assertUnauthorized();

        $this->actingAs($this->helper, 'api');
        foreach (range(1, 20) as $attempt) {
            $this->postJson('/api/pets/mel/help/offers', ['message' => 'x'])->assertUnprocessable();
        }
        $this->postJson('/api/pets/mel/help/offers', ['message' => 'x'])->assertTooManyRequests();
    }

    public function test_offer_for_a_rescued_pet_goes_to_the_organization(): void
    {
        $this->rescuedPet()->helpRequests()->create(['type' => 'FOSTER', 'description' => 'x']);

        $this->actingAs($this->helper, 'api')->postJson('/api/pets/resgatado/help/offers', ['message' => 'x'])->assertCreated();

        Mail::assertSent(HelpOfferMail::class, fn (HelpOfferMail $mail): bool => $mail->hasTo('ong@example.com'));
    }

    public function test_new_pets_of_a_tutor_are_limited(): void
    {
        $this->actingAs($this->tutor, 'api');
        foreach (range(1, 10) as $attempt) {
            $this->postJson('/api/pets', $this->payload())->assertCreated();
        }

        $this->postJson('/api/pets', $this->payload())->assertTooManyRequests();
    }

    public function test_team_takes_a_pet_down_and_back(): void
    {
        $pet = $this->rescuedPet();
        $pet->helpRequests()->create(['type' => 'FOOD', 'description' => 'x']);
        TimelinePost::create(['pet_id' => $pet->id, 'user_id' => $pet->organization->user_id, 'title' => 'x', 'content' => 'x']);
        $this->helper->followedPets()->attach($pet);
        Report::create(['reporter_user_id' => $this->helper->id, 'target_type' => 'pet', 'target_id' => $pet->id, 'reason' => 'money_request', 'description' => 'x', 'status' => 'OPEN']);
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $url = "/api/admin/pets/{$pet->id}/visibility";

        $this->actingAs($pet->organization->user, 'api')->patchJson($url, ['hidden' => true])->assertForbidden();
        $this->actingAs($admin, 'api')->patchJson($url, ['hidden' => true])->assertOk()->assertJsonPath('result.hidden', true);
        $this->getJson('/api/admin/reports')->assertJsonPath('result.data.0.target_hidden', true)->assertJsonPath('result.data.0.target_slug', 'resgatado');
        $this->getJson('/api/pets/resgatado')->assertOk();

        $this->actingAs($this->helper, 'api');
        foreach (['', '/timeline', '/needs', '/transparency'] as $path) {
            $this->getJson("/api/pets/resgatado{$path}")->assertNotFound();
        }
        foreach (['/api/pets', '/api/pets?followed=1', '/api/pets?help=1', '/api/feed'] as $list) {
            $this->getJson($list)->assertOk()->assertJsonCount(0, 'result.data');
        }
        $this->getJson('/api/organizations/ong')->assertOk()->assertJsonCount(0, 'result.pets');
        $this->postJson('/api/pets/resgatado/help/offers', ['message' => 'x'])->assertNotFound();
        $this->postJson('/api/donations', ['pet_id' => $pet->id, 'amount' => 10, 'payment_method' => 'pix'])->assertUnprocessable();
        $this->postJson('/api/sponsorships/checkout', ['pet_id' => $pet->id, 'monthly_amount' => 10])->assertUnprocessable();

        $this->actingAs($pet->organization->user, 'api')->getJson('/api/pets/resgatado')->assertOk()->assertJsonPath('result.hidden', true);
        $this->getJson('/api/pets?managed=1')->assertJsonCount(1, 'result.data');

        $this->actingAs($admin, 'api')->patchJson($url, ['hidden' => false])->assertOk();
        $this->actingAs($this->helper, 'api')->getJson('/api/pets/resgatado')->assertOk()->assertJsonPath('result.hidden', false);
    }

    private function payload(array $data = []): array
    {
        return $data + [
            'name' => 'Mel', 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ];
    }

    private function pet(): Pet
    {
        return Pet::create($this->payload(['slug' => 'mel', 'user_id' => $this->tutor->id, 'urgency_level' => 'LOW']));
    }

    private function rescuedPet(): Pet
    {
        $organization = Organization::create([
            'user_id' => User::factory()->create(['role' => UserRole::ONG, 'email' => 'ong@example.com'])->id,
            'name' => 'ONG', 'slug' => 'ong', 'city' => 'Curitiba', 'state' => 'PR', 'verified' => true, 'trust_score' => 90,
        ]);

        return Pet::create($this->payload(['name' => 'Resgatado', 'slug' => 'resgatado', 'organization_id' => $organization->id]));
    }
}
