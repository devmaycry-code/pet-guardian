<?php

namespace Tests\Feature;

use App\Models\Pet;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TimelineLikeApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_likes_and_unlikes_without_duplicating(): void
    {
        [$ana, $bia] = User::factory()->count(2)->create()->all();
        $pet = Pet::create([
            'name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
        $post = TimelinePost::create(['pet_id' => $pet->id, 'user_id' => $ana->id, 'title' => 'Oi', 'content' => 'x']);
        $url = "/api/timeline/{$post->id}/like";

        $this->postJson($url)->assertUnauthorized();
        $this->deleteJson($url)->assertUnauthorized();
        $this->getJson('/api/pets/luna/timeline')->assertOk()
            ->assertJsonPath('result.0.likes_count', 0)->assertJsonMissingPath('result.0.liked');

        $this->actingAs($bia, 'api')->postJson($url)->assertOk()->assertJsonPath('result.likes_count', 1);
        $this->actingAs($ana, 'api')->getJson('/api/pets/luna/timeline')->assertJsonPath('result.0.liked', false);

        $this->postJson($url)->assertOk()->assertJsonPath('result', ['liked' => true, 'likes_count' => 2]);
        $this->postJson($url)->assertOk()->assertJsonPath('result.likes_count', 2);
        $this->getJson('/api/pets/luna/timeline')
            ->assertJsonPath('result.0.liked', true)->assertJsonPath('result.0.likes_count', 2);

        $this->deleteJson($url)->assertOk()->assertJsonPath('result', ['liked' => false, 'likes_count' => 1]);
        $this->deleteJson($url)->assertOk()->assertJsonPath('result.likes_count', 1);
        $this->postJson('/api/timeline/999/like')->assertNotFound();
    }
}
