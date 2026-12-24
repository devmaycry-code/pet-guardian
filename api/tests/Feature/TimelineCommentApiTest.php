<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\TimelineComment;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class TimelineCommentApiTest extends TestCase
{
    use RefreshDatabase;

    private User $tutor;

    private Pet $pet;

    private TimelinePost $post;

    private string $url;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tutor = User::factory()->create(['name' => 'Marina Rocha']);
        $this->pet = Pet::query()->create([
            'user_id' => $this->tutor->id, 'name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
        $this->post = $this->pet->timelinePosts()->create(['user_id' => $this->tutor->id, 'title' => 'Vacina', 'content' => 'x', 'type' => 'UPDATE']);
        $this->url = "/api/timeline/{$this->post->id}/comments";
    }

    public function test_confirmed_people_comment_and_everybody_reads(): void
    {
        $this->postJson($this->url, ['content' => 'Oi'])->assertUnauthorized();
        $this->actingAs(User::factory()->unverified()->create(), 'api')->postJson($this->url, ['content' => 'Oi'])
            ->assertForbidden()->assertJsonPath('detail', 'Confirme seu e-mail para continuar.');

        $ana = User::factory()->create(['name' => 'Ana Lima']);
        $this->actingAs($ana, 'api')->postJson($this->url, ['content' => '  Que linda!  '])->assertCreated()
            ->assertJsonPath('result.content', 'Que linda!')->assertJsonPath('result.author', ['name' => 'Ana', 'caretaker' => false])
            ->assertJsonPath('result.mine', true)->assertJsonPath('result.can_delete', true);
        $this->actingAs($this->tutor, 'api')->postJson($this->url, ['content' => 'Obrigada'])->assertCreated();
        auth('api')->forgetUser();

        $this->getJson($this->url)->assertOk()
            ->assertJsonPath('result.data.0.author', ['name' => 'Marina', 'caretaker' => true])
            ->assertJsonPath('result.data.1.mine', false)->assertJsonPath('result.data.1.can_delete', false)
            ->assertJsonMissing(['name' => 'Ana Lima']);
        $this->getJson('/api/pets/luna/timeline')->assertJsonPath('result.0.comments_count', 2);

        foreach (['', '   ', str_repeat('a', 501), ['x']] as $invalid) {
            $this->travel(1)->minutes();
            $this->actingAs($ana, 'api')->postJson($this->url, ['content' => $invalid])->assertUnprocessable();
        }
    }

    public function test_organization_comments_with_the_name_of_its_profile(): void
    {
        $owner = User::factory()->create(['name' => 'Carla Dias', 'role' => UserRole::ONG]);
        Organization::query()->create(['user_id' => $owner->id, 'name' => 'Patinhas', 'slug' => 'patinhas', 'description' => 'x', 'city' => 'Itajaí', 'state' => 'SC']);

        $this->actingAs($owner, 'api')->postJson($this->url, ['content' => 'Oi'])->assertJsonPath('result.author.name', 'Patinhas');
    }

    #[DataProvider('texts')]
    public function test_links_are_refused(string $text, bool $accepted): void
    {
        $response = $this->actingAs($this->tutor, 'api')->postJson($this->url, ['content' => $text]);

        $accepted ? $response->assertCreated() : $response->assertUnprocessable()->assertJsonValidationErrors('content');
    }

    public static function texts(): array
    {
        return [
            'https' => ['Ajude em https://golpe.com/x', false],
            'www' => ['WWW.golpe.info', false],
            'domain' => ['Entre em golpe.com agora', false],
            'brazilian domain' => ['vakinha.com.br', false],
            'capital letters' => ['Golpe.COM', false],
            'short link' => ['wa.me/5547999', false],
            'other ending with a path' => ['meusite.info/doar', false],
            'missing space' => ['Que legal.Se precisar, chama', true],
            'numbers' => ['Pesa 4.5 kg e tomou 1/2 comprimido...', true],
            'emoji' => ['Linda demais 😍!!!', true],
        ];
    }

    public function test_author_caretaker_and_team_delete_and_others_do_not(): void
    {
        $author = User::factory()->create();
        $comment = fn () => $this->post->comments()->create(['user_id' => $author->id, 'content' => 'Oi']);

        $kept = $comment();
        $this->deleteJson("/api/comments/{$kept->id}")->assertUnauthorized();
        $this->actingAs(User::factory()->create(), 'api')->deleteJson("/api/comments/{$kept->id}")->assertForbidden();

        foreach ([$author, $this->tutor, User::factory()->create(['role' => UserRole::ADMIN])] as $allowed) {
            $this->actingAs($allowed, 'api')->deleteJson("/api/comments/{$comment()->id}")->assertOk();
        }
        $this->assertSame([$kept->id], TimelineComment::query()->pluck('id')->all());

        $this->post->delete();
        $this->assertSame(0, TimelineComment::query()->count());
    }

    public function test_pages_bring_the_newest_first_with_a_fixed_number_of_queries(): void
    {
        foreach (User::factory()->count(12)->create() as $i => $user) {
            $this->post->comments()->create(['user_id' => $user->id, 'content' => "c$i"]);
        }
        $this->actingAs($this->tutor, 'api');

        $this->expectsDatabaseQueryCount(7);
        $first = $this->getJson($this->url)->assertOk()->assertJsonCount(10, 'result.data')
            ->assertJsonPath('result.data.0.content', 'c11')->assertJsonPath('result.meta.last_page', 2);
        $this->assertTrue($first->json('result.data.9.can_delete'));
    }

    public function test_comments_are_limited_by_the_minute(): void
    {
        $this->actingAs($this->tutor, 'api');
        foreach (range(1, 5) as $i) {
            $this->postJson($this->url, ['content' => "c$i"])->assertCreated();
        }
        $this->postJson($this->url, ['content' => 'c6'])->assertTooManyRequests();
    }

    public function test_updates_of_a_pet_taken_down_disappear_for_others(): void
    {
        $this->pet->forceFill(['hidden_at' => now()])->save();
        $this->getJson($this->url)->assertNotFound();

        $this->actingAs(User::factory()->create(), 'api');
        $this->postJson($this->url, ['content' => 'Oi'])->assertNotFound();
        $this->postJson("/api/timeline/{$this->post->id}/like")->assertNotFound();

        $this->actingAs($this->tutor, 'api')->getJson($this->url)->assertOk();
    }

    public function test_report_keeps_the_text_after_the_comment_is_deleted(): void
    {
        $author = User::factory()->create(['name' => 'Beto Souza']);
        $comment = $this->post->comments()->create(['user_id' => $author->id, 'content' => 'Me manda um pix']);
        $report = ['target_type' => 'comment', 'target_id' => $comment->id, 'reason' => 'money_request', 'target_text' => 'forjado'];
        $reporter = User::factory()->create();

        $this->actingAs($author, 'api')->postJson('/api/reports', $report)->assertUnprocessable();
        $this->actingAs($reporter, 'api')->postJson('/api/reports', ['reason' => 'fake_pet'] + $report)->assertUnprocessable();
        $this->postJson('/api/reports', $report)->assertCreated();
        $this->postJson('/api/reports', $report)->assertUnprocessable()->assertJsonPath('errors.target_id.0', 'Você já denunciou este comentário.');
        $this->postJson('/api/reports', ['target_id' => 999] + $report)->assertUnprocessable();
        $this->postJson('/api/reports', ['target_type' => 'pet', 'target_id' => $this->pet->id, 'reason' => 'fake_pet'])->assertJsonValidationErrors('description');

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $this->actingAs($admin, 'api')->getJson('/api/admin/reports')->assertOk()
            ->assertJsonPath('result.data.0.target_name', 'Beto Souza')
            ->assertJsonPath('result.data.0.comment', [
                'text' => 'Me manda um pix', 'exists' => true, 'pet_slug' => 'luna', 'update_id' => $this->post->id,
            ])
            ->assertJsonPath('result.data.0.author', ['id' => $author->id, 'restricted' => false]);

        $this->deleteJson("/api/comments/{$comment->id}")->assertOk();
        $this->getJson('/api/admin/reports')->assertJsonPath('result.data.0.comment.text', 'Me manda um pix')
            ->assertJsonPath('result.data.0.comment.exists', false)->assertJsonPath('result.data.0.target_name', 'Beto Souza');
        $id = Report::query()->value('id');
        $this->patchJson("/api/admin/reports/$id", ['status' => 'RESOLVED', 'resolution_note' => 'Golpe'])->assertOk()
            ->assertJsonPath('result.comment.text', 'Me manda um pix');
    }

    public function test_team_restricts_and_restores_an_account(): void
    {
        $author = User::factory()->create();
        $url = "/api/admin/users/{$author->id}/restriction";
        $this->actingAs($author, 'api')->patchJson($url, ['restricted' => false])->assertForbidden();

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $this->actingAs($admin, 'api')->patchJson($url, ['restricted' => true])->assertOk()->assertJsonPath('result.restricted', true);
        $this->actingAs($author->refresh(), 'api')->postJson($this->url, ['content' => 'Oi'])->assertForbidden()
            ->assertJsonPath('detail', 'A equipe suspendeu seus comentários e conversas por causa de uma denúncia.');
        $this->postJson("/api/timeline/{$this->post->id}/like")->assertOk();

        $this->actingAs($admin, 'api')->patchJson($url, ['restricted' => false])->assertOk();
        $this->actingAs($author->refresh(), 'api')->postJson($this->url, ['content' => 'Oi'])->assertCreated();
    }
}
