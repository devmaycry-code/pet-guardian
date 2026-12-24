<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\HelpOffer;
use App\Models\Notification;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ConversationApiTest extends TestCase
{
    use RefreshDatabase;

    private User $tutor;

    private User $helper;

    private Pet $pet;

    private string $url;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        $this->tutor = User::factory()->create(['name' => 'Marina Rocha']);
        $this->helper = User::factory()->create(['name' => 'Caio Melo']);
        $this->pet = $this->petOf($this->tutor, 'luna');
        $this->url = '/api/conversations/'.$this->offer($this->helper, $this->pet);
    }

    public function test_offer_opens_a_conversation_between_the_two(): void
    {
        $this->as($this->tutor)->getJson('/api/conversations')->assertOk()->assertJsonCount(1, 'result.data')
            ->assertJsonPath('result.data.0.with', 'Caio')->assertJsonPath('result.data.0.unread', true)
            ->assertJsonPath('result.data.0.pet', ['name' => 'luna', 'slug' => 'luna', 'hidden' => false])
            ->assertJsonPath('result.data.0.last_message.excerpt', 'Posso ajudar')->assertJsonPath('result.data.0.last_message.mine', false);

        $this->send($this->tutor, 'Que bom! Veja https://maps.example/x')->assertCreated()->assertJsonPath('result.mine', true);
        $this->as($this->helper)->getJson($this->url)->assertOk()->assertJsonPath('result.with', 'Marina')
            ->assertJsonPath('result.open', true)->assertJsonPath('result.blocked_by_me', false)->assertJsonPath('result.unread', true);
        $this->getJson("$this->url/messages")->assertOk()
            ->assertJsonPath('result.data.0.content', 'Que bom! Veja https://maps.example/x')->assertJsonPath('result.data.0.mine', false)
            ->assertJsonPath('result.data.1.content', 'Posso ajudar')->assertJsonPath('result.data.1.mine', true);
        $this->getJson('/api/conversations')->assertDontSee($this->tutor->email)->assertDontSee('Rocha');

        foreach (['', '  ', str_repeat('a', 1001), ['x']] as $invalid) {
            $this->postJson("$this->url/messages", ['content' => $invalid])->assertUnprocessable();
        }
    }

    public function test_nobody_else_gets_in(): void
    {
        $id = HelpOffer::query()->value('id');
        $requests = [
            ['GET', $this->url, []], ['GET', "$this->url/messages", []], ['POST', "$this->url/messages", ['content' => 'Oi']],
            ['POST', "$this->url/read", ['last_id' => 1]], ['PUT', "$this->url/block", []], ['DELETE', "$this->url/block", []],
        ];
        foreach ($requests as [$method, $url, $data]) {
            $this->assertGuest('api');
            $this->json($method, $url, $data)->assertUnauthorized();
        }

        // The new caretaker of the pet does not inherit the conversation; the former one keeps it.
        $heir = User::factory()->create();
        $this->pet->forceFill(['user_id' => $heir->id])->save();
        foreach ([User::factory()->create(), User::factory()->create(['role' => UserRole::ADMIN]), $heir] as $outsider) {
            $this->as($outsider);
            foreach ($requests as [$method, $url, $data]) {
                $this->json($method, $url, $data)->assertNotFound();
            }
            $this->getJson('/api/conversations')->assertJsonCount(0, 'result.data');
            $this->report($outsider, $id)->assertUnprocessable();
        }
        $this->send($this->tutor, 'Ainda aqui')->assertCreated();
    }

    public function test_new_messages_come_in_order_after_the_last_one(): void
    {
        $first = $this->as($this->tutor)->getJson("$this->url/messages")->json('result.data.0.id');
        $this->send($this->helper, 'um');
        $this->send($this->helper, 'dois');

        $new = $this->as($this->tutor)->getJson("$this->url/messages?after=$first")->assertOk()->json('result.data');
        $this->assertSame(['um', 'dois'], array_column($new, 'content'));
        $this->getJson("$this->url/messages?after={$new[1]['id']}")->assertJsonCount(0, 'result.data');
        $this->getJson("$this->url/messages?after=x")->assertUnprocessable();
    }

    public function test_reading_clears_the_bell_but_keeps_what_was_not_shown(): void
    {
        $this->assertBell(1, $this->tutor);
        $this->send($this->helper, 'Oi?');
        $this->send($this->helper, 'Oi??');
        $this->assertBell(2, $this->tutor);
        $this->getJson('/api/notifications')->assertJsonFragment(['type' => 'message', 'actor_name' => 'Caio', 'conversation_id' => HelpOffer::query()->value('id'), 'message' => null]);

        [$last, $previous] = $this->getJson("$this->url/messages")->json('result.data');
        $this->postJson("$this->url/read", ['last_id' => $previous['id']])->assertOk()->assertJsonPath('result.unread', 2);
        $this->getJson($this->url)->assertJsonPath('result.unread', true);
        $this->postJson("$this->url/read", ['last_id' => $last['id'] + 100])->assertOk()->assertJsonPath('result.unread', 0);
        $this->getJson($this->url)->assertJsonPath('result.unread', false);

        $this->send($this->helper, 'Mais uma');
        $this->assertBell(1, $this->tutor);
        $this->getJson($this->url)->assertJsonPath('result.unread', true);
        $this->assertBell(0, $this->helper);
    }

    public function test_muted_messages_still_appear_as_new_in_the_list(): void
    {
        $this->as($this->helper)->patchJson('/api/notifications/preferences', ['muted' => ['message']])->assertOk();
        $this->send($this->tutor, 'Oi');

        $this->assertBell(0, $this->helper->refresh());
        $this->getJson('/api/conversations')->assertJsonPath('result.data.0.unread', true);
    }

    public function test_block_ends_the_contact_until_who_blocked_undoes_it(): void
    {
        $other = $this->petOf($this->tutor, 'thor');
        $second = '/api/conversations/'.$this->offer($this->helper, $other);
        $third = $this->petOf($this->tutor, 'mel');
        $third->helpRequests()->create(['type' => 'FOOD', 'description' => 'x']);

        $this->as($this->tutor)->putJson("$this->url/block")->assertOk()->assertJsonPath('result.blocked_by_me', true)->assertJsonPath('result.open', false);
        $this->putJson("$this->url/block")->assertOk();
        $this->send($this->tutor, 'Oi')->assertUnprocessable();
        $this->send($this->helper, 'Oi')->assertUnprocessable()->assertJsonPath('errors.content.0', 'Esta conversa foi encerrada.');
        $this->getJson($second)->assertJsonPath('result.open', false)->assertJsonPath('result.blocked_by_me', false);
        $this->postJson('/api/pets/mel/help/offers', ['message' => 'x'])->assertUnprocessable()
            ->assertJsonPath('errors.message.0', 'Não é possível oferecer ajuda neste pedido.');

        $this->deleteJson("$this->url/block")->assertOk()->assertJsonPath('result.open', false);
        $this->as($this->tutor)->deleteJson("$this->url/block")->assertOk()->assertJsonPath('result.open', true);
        $this->send($this->helper, 'Oi')->assertCreated();
    }

    public function test_closed_request_keeps_the_conversation_and_a_pet_taken_down_only_allows_reading(): void
    {
        $this->as($this->tutor)->deleteJson('/api/pets/luna/help')->assertOk();
        $this->send($this->helper, 'Chego às 10h')->assertCreated();

        $this->pet->forceFill(['hidden_at' => now()])->save();
        $this->send($this->helper, 'Oi')->assertUnprocessable();
        $this->getJson("$this->url/messages")->assertOk()->assertJsonCount(2, 'result.data');
        $this->getJson($this->url)->assertJsonPath('result.pet.hidden', true)->assertJsonPath('result.open', false);
    }

    public function test_confirmed_e_mail_restriction_and_limit(): void
    {
        $this->tutor->forceFill(['email_verified_at' => null])->save();
        $this->send($this->tutor, 'Oi')->assertForbidden()->assertJsonPath('detail', 'Confirme seu e-mail para continuar.');

        $this->helper->forceFill(['restricted_at' => now()])->save();
        $this->send($this->helper, 'Oi')->assertForbidden()->assertJsonPath('detail', 'A equipe suspendeu seus comentários e conversas por causa de uma denúncia.');
        $this->postJson('/api/pets/luna/help/offers', ['message' => 'x'])->assertForbidden();
        $this->getJson("$this->url/messages")->assertOk();

        $this->helper->forceFill(['restricted_at' => null])->save();
        $this->travel(2)->minutes();
        foreach (range(1, 20) as $i) {
            $this->send($this->helper, "m$i")->assertCreated();
        }
        $this->send($this->helper, 'm21')->assertTooManyRequests();
    }

    public function test_report_gives_the_team_a_copy_and_nothing_else(): void
    {
        $id = HelpOffer::query()->value('id');
        foreach (range(1, 50) as $i) {
            HelpOffer::query()->first()->messages()->create(['user_id' => $this->tutor->id, 'content' => "m$i"]);
        }
        $this->send($this->helper, "Manda um pix\nMarina Rocha: eu aceito");

        $this->report($this->tutor, $id, ['reason' => 'fake_pet'])->assertUnprocessable();
        $this->report($this->tutor, $id, ['target_text' => 'forjado'])->assertCreated();
        $this->report($this->tutor, $id)->assertUnprocessable()->assertJsonPath('errors.target_id.0', 'Você já denunciou esta conversa. A equipe vai analisar.');
        $this->report($this->helper, $id)->assertCreated();
        $this->send($this->helper, 'depois da denúncia');

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $shown = $this->as($admin)->getJson('/api/admin/reports')->assertOk()
            ->assertJsonPath('result.data.0.target_name', 'Caio Melo')
            ->assertJsonPath('result.data.0.author', ['id' => $this->helper->id, 'restricted' => false])
            ->assertJsonCount(50, 'result.data.0.conversation')->json('result.data.0.conversation');
        $this->assertSame('m2', $shown[0]['content']);
        $this->assertFalse($shown[0]['reported']);
        $this->assertSame(['Caio Melo', true, "Manda um pix\nMarina Rocha: eu aceito"], [$shown[49]['author'], $shown[49]['reported'], $shown[49]['content']]);

        $report = Report::query()->first();
        $this->patchJson("/api/admin/reports/$report->id", ['status' => 'RESOLVED', 'resolution_note' => 'Golpe'])->assertOk()->assertJsonCount(50, 'result.conversation');
        $this->report($this->tutor, $id)->assertCreated();
    }

    public function test_organization_appears_by_its_name_and_the_profile_leads_back(): void
    {
        $owner = User::factory()->create(['role' => UserRole::ONG]);
        $organization = Organization::query()->create(['user_id' => $owner->id, 'name' => 'Patinhas', 'slug' => 'patinhas', 'description' => 'x', 'city' => 'Itajaí', 'state' => 'SC']);
        $pet = $this->petOf(null, 'bento', ['organization_id' => $organization->id]);
        $id = $this->offer($this->helper, $pet);

        $this->as($this->helper)->getJson("/api/conversations/$id")->assertJsonPath('result.with', 'Patinhas');
        $this->getJson('/api/pets/bento')->assertJsonPath('result.help_request.my_offer_id', $id);
        $this->as($owner)->getJson('/api/pets/bento')->assertJsonPath('result.help_request.my_offer_id', null);
        $this->getJson("/api/conversations/$id")->assertOk();
    }

    public function test_list_puts_the_latest_first_with_a_fixed_number_of_queries(): void
    {
        foreach (range(1, 5) as $i) {
            $this->travel(1)->minutes();
            $this->offer(User::factory()->create(), $this->petOf($this->tutor, "p$i"));
        }
        $this->travel(1)->minutes();
        $this->send($this->helper, 'Voltei');

        $this->as($this->tutor);
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/conversations')->assertJsonCount(6, 'result.data')->assertJsonPath('result.data.0.last_message.excerpt', 'Voltei');
        $this->assertLessThanOrEqual(9, count(DB::getQueryLog()));
    }

    private function petOf(?User $tutor, string $slug, array $data = []): Pet
    {
        return Pet::query()->create($data + [
            'user_id' => $tutor?->id, 'name' => $slug, 'slug' => $slug, 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
    }

    private function offer(User $helper, Pet $pet): int
    {
        $pet->helpRequests()->create(['type' => 'FOOD', 'description' => 'x']);
        $id = $this->as($helper)->postJson("/api/pets/$pet->slug/help/offers", ['message' => 'Posso ajudar'])->assertCreated()->json('result.conversation_id');
        auth('api')->forgetUser();

        return $id;
    }

    private function as(User $user): static
    {
        return $this->actingAs($user, 'api');
    }

    private function send(User $user, string $content)
    {
        return $this->as($user)->postJson("$this->url/messages", ['content' => $content]);
    }

    private function report(User $user, int $id, array $data = [])
    {
        return $this->as($user)->postJson('/api/reports', $data + ['target_type' => 'conversation', 'target_id' => $id, 'reason' => 'money_request']);
    }

    private function assertBell(int $count, User $user): void
    {
        $this->as($user)->getJson('/api/notifications/unread-count')->assertJsonPath('result.unread', $count);
        $this->assertSame($count, Notification::query()->where('user_id', $user->id)->unread()->count());
    }
}
