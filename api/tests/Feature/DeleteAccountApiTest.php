<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\Sponsorship;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DeleteAccountApiTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/auth/account';

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
    }

    public function test_everything_of_the_account_is_removed_and_nothing_else(): void
    {
        $owner = User::factory()->create(['role' => UserRole::ONG]);
        $organization = $owner->organization()->create(['name' => 'Patas', 'slug' => 'patas', 'description' => 'd', 'city' => 'Curitiba', 'state' => 'PR']);
        $home = $owner->temporaryHome()->create(['description' => 'd', 'capacity' => 2, 'city' => 'Curitiba', 'state' => 'PR']);
        $gone = [
            $this->pet('org', ['organization_id' => $organization->id]),
            $this->pet('home', ['temporary_home_id' => $home->id]),
            $this->pet('own', ['user_id' => $owner->id]),
            $this->pet('memorial', ['organization_id' => $organization->id, 'memorial_at' => now()]),
        ];
        $other = User::factory()->create();
        $kept = $this->pet('kept', ['user_id' => $other->id]);
        foreach ([...$gone, $kept] as $pet) {
            Storage::disk('public')->put("pets/{$pet->id}/avatars/a.jpg", 'x');
        }

        $post = $kept->timelinePosts()->create(['user_id' => $other->id, 'title' => 't', 'content' => 'c', 'type' => 'UPDATE']);
        $this->actingAs($owner, 'api')->postJson("/api/timeline/{$post->id}/comments", ['content' => 'Que lindo'])->assertCreated();
        $post->comments()->create(['user_id' => $other->id, 'content' => 'Obrigada']);
        $this->assertSame(1, Notification::query()->where('user_id', $other->id)->count());

        $against = $this->report($other, ['target_type' => 'comment', 'target_id' => 1, 'target_text' => 'Que lindo', 'target_user_id' => $owner->id]);
        $by = $this->report($owner, ['target_type' => 'pet', 'target_id' => $kept->id]);

        $this->actingAs($owner, 'api')->deleteJson(self::URL, ['current_password' => 'password'])
            ->assertOk()->assertJsonPath('title', 'Conta excluída');

        $this->assertModelMissing($owner);
        $this->assertSame([$kept->id], Pet::query()->pluck('id')->all());
        $this->assertSame(0, Organization::query()->count());
        $this->assertSame(["pets/{$kept->id}/avatars/a.jpg"], Storage::disk('public')->allFiles());
        $this->assertSame(['Obrigada'], DB::table('timeline_comments')->pluck('content')->all());
        $this->assertSame(0, Notification::query()->count());
        $this->assertModelMissing($by);
        $this->assertSame(['Que lindo', null], [$against->refresh()->target_text, $against->target_user_id]);
        $this->actingAs(User::factory()->create(['role' => UserRole::ADMIN]), 'api')
            ->getJson('/api/admin/reports')->assertOk()->assertJsonPath('result.meta.total', 1);
    }

    public function test_session_ends_and_the_address_can_be_used_again(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);
        $token = $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->json('result.access_token');

        $this->withToken($token)->deleteJson(self::URL, ['current_password' => 'password'])->assertOk();
        auth('api')->forgetUser();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
        $this->withToken($token)->postJson('/api/auth/refresh')->assertUnauthorized();
        $this->withoutToken()->postJson('/api/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'outra-senha'])->assertCreated();
    }

    public function test_refuses_without_the_password_for_admins_and_with_an_active_support(): void
    {
        $this->deleteJson(self::URL, ['current_password' => 'password'])->assertUnauthorized();

        $user = User::factory()->create();
        $this->actingAs($user, 'api');
        $this->deleteJson(self::URL)->assertJsonValidationErrors('current_password');
        $this->deleteJson(self::URL, ['current_password' => 'errada'])->assertJsonValidationErrors('current_password');

        $support = Sponsorship::create(['user_id' => $user->id, 'pet_id' => $this->pet('luna', ['user_id' => $user->id])->id, 'target_type' => 'pet', 'target_identifier' => '1', 'monthly_amount' => 10, 'status' => 'ACTIVE']);
        $this->deleteJson(self::URL, ['current_password' => 'password'])
            ->assertConflict()->assertJsonPath('detail', 'Cancele seus apoios mensais antes de excluir a conta.');
        $this->assertModelExists($user);
        $support->update(['status' => 'CANCELED']);
        $this->deleteJson(self::URL, ['current_password' => 'password'])->assertOk();

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $this->actingAs($admin, 'api')->deleteJson(self::URL, ['current_password' => 'password'])->assertForbidden();
        $this->assertModelExists($admin);
    }

    public function test_deleting_a_pet_removes_its_photos(): void
    {
        $user = User::factory()->create();
        $pet = $this->pet('luna', ['user_id' => $user->id]);
        Storage::disk('public')->put("pets/{$pet->id}/avatars/a.jpg", 'x');

        $this->actingAs($user, 'api')->deleteJson('/api/pets/luna')->assertOk();
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    private function pet(string $slug, array $owner): Pet
    {
        return Pet::create($owner + [
            'name' => $slug, 'slug' => $slug, 'species' => 'cat', 'gender' => 'female', 'age' => '1',
            'size' => 'small', 'story' => 's', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
    }

    private function report(User $reporter, array $target): Report
    {
        return Report::create($target + ['reporter_user_id' => $reporter->id, 'reason' => 'spam', 'description' => '', 'status' => 'OPEN']);
    }
}
