<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\Pet;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class NotificationApiTest extends TestCase
{
    use RefreshDatabase;

    private User $tutor;

    private Pet $pet;

    private TimelinePost $post;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        $this->tutor = User::factory()->create(['name' => 'Marina Rocha']);
        $this->pet = Pet::query()->create([
            'user_id' => $this->tutor->id, 'name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
        $this->post = $this->pet->timelinePosts()->create(['user_id' => $this->tutor->id, 'title' => 'Vacina', 'content' => 'x', 'type' => 'UPDATE']);
    }

    public function test_likes_are_grouped_until_read_and_liking_again_is_not_news(): void
    {
        [$ana, $bia, $caio] = $this->people('Ana Lima', 'Bia Reis', 'Caio Melo');
        $this->like($ana);
        $this->travel(1)->seconds();
        $this->like($bia);
        $this->like($this->tutor);

        $list = $this->as($this->tutor)->getJson('/api/notifications')->assertOk()->assertJsonCount(1, 'result.data')
            ->assertJsonPath('result.data.0.type', 'like')->assertJsonPath('result.data.0.actor_name', 'Bia')
            ->assertJsonPath('result.data.0.actors_count', 2)->assertJsonPath('result.data.0.read', false)
            ->assertJsonPath('result.data.0.pet', ['name' => 'Luna', 'slug' => 'luna'])
            ->assertJsonPath('result.data.0.update', ['id' => $this->post->id, 'title' => 'Vacina']);
        $this->assertUnread(1, $this->tutor);

        $this->unlike($bia);
        $this->as($this->tutor)->getJson('/api/notifications')->assertJsonPath('result.data.0.actor_name', 'Ana')->assertJsonPath('result.data.0.actors_count', 1);
        $this->unlike($ana);
        $this->assertUnread(0, $this->tutor);
        $this->as($this->tutor)->getJson('/api/notifications')->assertJsonCount(0, 'result.data');

        $this->like($ana);
        $id = Notification::query()->value('id');
        $this->as($this->tutor)->postJson('/api/notifications/read', ['ids' => [$id]])->assertOk()->assertJsonPath('result.unread', 0);
        $this->unlike($ana);
        $this->like($ana);
        $this->assertUnread(0, $this->tutor);

        $this->like($caio);
        $this->assertUnread(1, $this->tutor);
        $this->assertSame(2, Notification::query()->count());
        $this->assertNotNull($list->json('result.data.0.updated_at'));
    }

    public function test_comment_reaches_the_caretaker_and_the_others_in_the_conversation_once(): void
    {
        [$ana, $bia] = $this->people('Ana Lima', 'Bia Reis');
        $first = $this->comment($ana, 'Oi');
        $this->comment($ana, 'Tudo bem?');
        $this->assertSame([['comment', $this->tutor->id]], $this->sent());

        $this->comment($this->tutor, 'Oi, Ana');
        $this->comment($bia, 'Que linda');
        $this->assertEqualsCanonicalizing([
            ['comment', $this->tutor->id], ['discussion', $ana->id],
        ], $this->sent());
        $this->as($this->tutor)->getJson('/api/notifications')->assertJsonPath('result.data.0.actor_name', 'Bia')->assertJsonPath('result.data.0.actors_count', 2);
        $this->as($ana)->getJson('/api/notifications')->assertJsonPath('result.data.0.actors_count', 2);

        $this->as($ana)->deleteJson("/api/comments/$first")->assertOk();
        $this->as($this->tutor)->getJson('/api/notifications')->assertJsonPath('result.data.0.actors_count', 2);

        $this->as($this->tutor)->deleteJson("/api/timeline/{$this->post->id}")->assertOk();
        $this->assertSame(0, Notification::query()->count());
    }

    public function test_deleting_the_only_comment_withdraws_the_notification(): void
    {
        [$ana] = $this->people('Ana Lima');
        $id = $this->comment($ana, 'Oi');
        $this->assertUnread(1, $this->tutor);

        $this->as($ana)->deleteJson("/api/comments/$id")->assertOk();
        $this->assertUnread(0, $this->tutor);
    }

    public function test_follow_update_and_help_offer(): void
    {
        [$ana, $bia] = $this->people('Ana Lima', 'Bia Reis');
        foreach ([$ana, $bia, $this->tutor] as $person) {
            $this->as($person)->postJson('/api/pets/luna/follow')->assertOk();
        }
        $this->as($bia)->deleteJson('/api/pets/luna/follow')->assertOk();
        $this->as($this->tutor)->getJson('/api/notifications')->assertJsonCount(1, 'result.data')
            ->assertJsonPath('result.data.0.type', 'follow')->assertJsonPath('result.data.0.actors_count', 1)->assertJsonPath('result.data.0.update', null);

        $this->postJson('/api/pets/luna/timeline', ['title' => 'Castração', 'content' => 'Correu bem', 'type' => 'UPDATE'])->assertCreated();
        $this->assertUnread(0, $bia);
        $this->as($ana)->getJson('/api/notifications')->assertJsonCount(1, 'result.data')
            ->assertJsonPath('result.data.0.type', 'pet_update')->assertJsonPath('result.data.0.actor_name', null)
            ->assertJsonPath('result.data.0.update.title', 'Castração');

        $this->pet->helpRequests()->create(['type' => 'FOOD', 'description' => 'Ração']);
        $this->postJson('/api/pets/luna/help/offers', ['message' => 'Tenho um saco de ração para doar.'])->assertCreated();
        $this->as($this->tutor)->getJson('/api/notifications')
            ->assertJsonFragment(['type' => 'help_offer', 'actor_name' => 'Ana', 'message' => 'Tenho um saco de ração para doar.']);
    }

    public function test_each_person_chooses_what_to_receive(): void
    {
        [$ana] = $this->people('Ana Lima');
        $this->as($ana)->postJson('/api/pets/luna/follow')->assertOk();
        $url = '/api/notifications/preferences';
        $this->as($this->tutor)->patchJson($url, ['muted' => ['inexistente']])->assertUnprocessable();
        $this->patchJson($url, [])->assertUnprocessable();
        $this->patchJson($url, ['muted' => ['like', 'like']])->assertOk()->assertJsonPath('result.muted_notifications', ['like']);
        $this->as($ana)->patchJson($url, ['muted' => ['pet_update']])->assertOk();
        $before = Notification::query()->count();

        $this->like($ana);
        $this->as($this->tutor->refresh())->postJson('/api/pets/luna/timeline', ['title' => 'Oi', 'content' => 'x', 'type' => 'UPDATE'])->assertCreated();
        $this->assertSame($before, Notification::query()->count());

        $this->comment($ana, 'Oi');
        $this->assertSame($before + 1, Notification::query()->count());
        $this->as($this->tutor)->patchJson($url, ['muted' => []])->assertOk()->assertJsonPath('result.muted_notifications', []);
    }

    public function test_nobody_reads_or_marks_the_notifications_of_others(): void
    {
        [$ana] = $this->people('Ana Lima');
        foreach (['getJson' => '/api/notifications', 'postJson' => '/api/notifications/read', 'patchJson' => '/api/notifications/preferences'] as $method => $url) {
            $this->{$method}($url)->assertUnauthorized();
        }
        $this->getJson('/api/notifications/unread-count')->assertUnauthorized();
        $this->like($ana);

        $this->as($ana)->getJson('/api/notifications')->assertJsonCount(0, 'result.data');
        $this->postJson('/api/notifications/read', ['ids' => [Notification::query()->value('id')]])->assertOk();
        $this->assertUnread(1, $this->tutor);
    }

    public function test_pets_taken_down_leave_the_list_and_the_count(): void
    {
        [$ana] = $this->people('Ana Lima');
        $this->like($ana);
        $this->pet->forceFill(['hidden_at' => now()])->save();

        $this->assertUnread(0, $this->tutor);
        $this->as($this->tutor)->getJson('/api/notifications')->assertJsonCount(0, 'result.data');
    }

    public function test_list_uses_a_fixed_number_of_queries(): void
    {
        foreach (range(1, 6) as $i) {
            $post = $this->pet->timelinePosts()->create(['user_id' => $this->tutor->id, 'title' => "N$i", 'content' => 'x', 'type' => 'UPDATE']);
            foreach (User::factory()->count(2)->create() as $user) {
                $this->as($user)->postJson("/api/timeline/{$post->id}/like")->assertOk();
            }
        }

        $this->as($this->tutor);
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/notifications')->assertOk()->assertJsonCount(6, 'result.data');
        $this->assertLessThanOrEqual(6, count(DB::getQueryLog()));
    }

    public function test_failure_to_notify_does_not_undo_the_action(): void
    {
        [$ana] = $this->people('Ana Lima');
        Exceptions::fake();
        Schema::drop('notification_actors');

        $this->like($ana);
        $this->comment($ana, 'Oi');
        $this->assertSame(1, $this->post->likes()->count());
        Exceptions::assertReportedCount(2);
    }

    public function test_old_read_notifications_are_pruned(): void
    {
        [$ana, $bia] = $this->people('Ana Lima', 'Bia Reis');
        $this->like($ana);
        Notification::query()->update(['read_at' => now()]);
        $this->like($bia);

        $this->travel(91)->days();
        $this->artisan('model:prune', ['--model' => [Notification::class]])->assertSuccessful();
        $this->assertSame([null], Notification::query()->pluck('read_at')->all());
    }

    /** @return list<User> */
    private function people(string ...$names): array
    {
        return array_map(fn (string $name) => User::factory()->create(['name' => $name]), $names);
    }

    private function as(User $user): static
    {
        return $this->actingAs($user, 'api');
    }

    private function like(User $user): void
    {
        $this->as($user)->postJson("/api/timeline/{$this->post->id}/like")->assertOk();
    }

    private function unlike(User $user): void
    {
        $this->as($user)->deleteJson("/api/timeline/{$this->post->id}/like")->assertOk();
    }

    private function comment(User $user, string $content): int
    {
        return $this->as($user)->postJson("/api/timeline/{$this->post->id}/comments", ['content' => $content])->assertCreated()->json('result.id');
    }

    private function assertUnread(int $count, User $user): void
    {
        $this->as($user)->getJson('/api/notifications/unread-count')->assertOk()->assertJsonPath('result.unread', $count);
    }

    /** @return list<array{string, int}> */
    private function sent(): array
    {
        return Notification::query()->orderBy('id')->get()->map(fn (Notification $sent) => [$sent->type->value, $sent->user_id])->all();
    }
}
